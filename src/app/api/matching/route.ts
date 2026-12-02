// Matching Results API - List and manage JD matches
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  jobDescriptionId: z.string().min(1).optional(),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
  sortBy: z.enum(['matchedAt', 'matchScore']).default('matchedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const updateMatchSchema = z.object({
  matchStatus: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  recruiterOverride: z.number().min(0).max(100).optional(),
  overrideReason: z.string().max(2000).optional(),
});

// ============================================
// GET /api/matching - List all matches with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'matching:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, jobDescriptionId, status, minScore, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (jobDescriptionId) where.jobDescriptionId = jobDescriptionId;
    if (status) where.matchStatus = status;
    if (minScore !== undefined) where.matchScore = { gte: minScore };

    // Execute queries
    const [matches, total] = await Promise.all([
      prisma.jDMatch.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          jobDescription: {
            select: { id: true, title: true, status: true },
          },
          candidate: {
            select: { id: true, firstName: true, lastName: true, email: true, jobTitle: true },
          },
          _count: {
            select: { details: true },
          },
        },
      }),
      prisma.jDMatch.count({ where }),
    ]);

    return NextResponse.json({
      matches,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[API:matching:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/matching - Bulk update matches
// ============================================

export async function PUT(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'matching:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { ids, ...updateData } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'Match IDs required' }, { status: 400 });
    }

    const data = updateMatchSchema.parse(updateData);

    // Verify all matches belong to company
    const matches = await prisma.jDMatch.findMany({
      where: { id: { in: ids }, companyId: auth.companyId },
      select: { id: true },
    });

    if (matches.length !== ids.length) {
      return NextResponse.json({ error: 'Some matches not found or access denied' }, { status: 404 });
    }

    // Bulk update
    const updated = await prisma.jDMatch.updateMany({
      where: { id: { in: ids } },
      data,
    });

    // Audit log for each match
    for (const id of ids) {
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'MATCH_GENERATED',
          entityType: 'JDMatch',
          entityId: id,
          newValues: data,
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });
    }

    return NextResponse.json({ success: true, updated: updated.count });
  } catch (error) {
    console.error('[API:matching:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/matching - Bulk delete/archive matches
// ============================================

export async function DELETE(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'matching:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const ids = searchParams.get('ids')?.split(',').filter(Boolean) || [];

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Match IDs required' }, { status: 400 });
    }

    // Verify all matches belong to company
    const matches = await prisma.jDMatch.findMany({
      where: { id: { in: ids }, companyId: auth.companyId },
      select: { id: true, jobDescriptionId: true },
    });

    if (matches.length !== ids.length) {
      return NextResponse.json({ error: 'Some matches not found or access denied' }, { status: 404 });
    }

    // Delete the matches and their details
    await prisma.jDMatchDetail.deleteMany({
      where: { jdMatchId: { in: ids } },
    });

    const deleted = await prisma.jDMatch.deleteMany({
      where: { id: { in: ids } },
    });

    // Audit log
    for (const match of matches) {
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'JD_UPDATED',
          entityType: 'JDMatch',
          entityId: match.id,
          oldValues: { jobDescriptionId: match.jobDescriptionId, deleted: true },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });
    }

    return NextResponse.json({ success: true, deleted: deleted.count });
  } catch (error) {
    console.error('[API:matching:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
