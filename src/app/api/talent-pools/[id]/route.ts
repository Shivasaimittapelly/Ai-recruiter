// Individual Talent Pool API - GET, PUT, DELETE for specific talent pool
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

// TalentPool model has only name/description/color/icon (+isSystem, managed by system)
const updateTalentPoolSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().max(50).optional(),
});

const querySchema = z.object({
  includeCandidates: z.boolean().default(false),
  candidatePage: z.coerce.number().int().min(1).default(1),
  candidateLimit: z.coerce.number().int().min(1).max(100).default(20),
  candidateSearch: z.string().optional(),
  candidateSortBy: z.enum(['name', 'createdAt', 'title', 'primarySkill']).default('createdAt'),
  candidateSortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const addCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1).max(500),
  addedBy: z.string().min(1).optional(),
  notes: z.string().max(1000).optional(),
});

const removeCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1).max(500),
});

const moveCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1).max(500),
  targetPoolId: z.string().min(1),
});

// ============================================
// GET /api/talent-pools/[id] - Get talent pool with details
// ============================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const pool = await prisma.talentPool.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
        _count: { select: { entries: true } },
      },
    });

    if (!pool) {
      return NextResponse.json({ error: 'Talent pool not found' }, { status: 404 });
    }

    let candidates = null;
    let candidateTotal = 0;

    if (query.includeCandidates) {
      const { candidatePage, candidateLimit, candidateSearch, candidateSortBy, candidateSortOrder } = query;
      const skip = (candidatePage - 1) * candidateLimit;

      const where: any = {
        talentPoolId: id,
      };

      if (candidateSearch) {
        where.candidate = {
          OR: [
            { firstName: { contains: candidateSearch, mode: 'insensitive' } },
            { lastName: { contains: candidateSearch, mode: 'insensitive' } },
            { email: { contains: candidateSearch, mode: 'insensitive' } },
            { jobTitle: { contains: candidateSearch, mode: 'insensitive' } },
            { currentCompany: { contains: candidateSearch, mode: 'insensitive' } },
            { primarySkill: { contains: candidateSearch, mode: 'insensitive' } },
            { secondarySkills: { hasSome: [candidateSearch] } },
          ],
        };
      }

      // Candidate-sourced sorts go through the relation; entry fields sort directly
      const candidateFieldMap: Record<string, string> = {
        name: 'firstName',
        title: 'jobTitle',
      };
      const entrySort = candidateSortBy === 'createdAt'
        ? { createdAt: candidateSortOrder }
        : { candidate: { [candidateFieldMap[candidateSortBy] ?? candidateSortBy]: candidateSortOrder } };

      [candidates, candidateTotal] = await Promise.all([
        prisma.talentPoolEntry.findMany({
          where,
          skip,
          take: candidateLimit,
          orderBy: entrySort,
          include: {
            candidate: {
              select: {
                id: true, firstName: true, lastName: true, email: true, phone: true,
                linkedIn: true, currentLocation: true, totalExperience: true,
                primarySkill: true, secondarySkills: true, currentCompany: true,
                status: true, jobTitle: true,
              },
            },
            addedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        }),
        prisma.talentPoolEntry.count({ where }),
      ]);
    }

    return NextResponse.json({
      talentPool: pool,
      candidates: candidates ? {
        data: candidates,
        pagination: { page: query.candidatePage, limit: query.candidateLimit, total: candidateTotal, totalPages: Math.ceil(candidateTotal / query.candidateLimit) },
      } : undefined,
    });
  } catch (error) {
    console.error('[API:talent-pools:[id]:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/talent-pools/[id] - Update talent pool or manage candidates
// ============================================

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    // Verify pool exists
    const pool = await prisma.talentPool.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!pool) {
      return NextResponse.json({ error: 'Talent pool not found' }, { status: 404 });
    }

    // Handle candidate management actions
    if (action === 'add_candidates') {
      const parsed = addCandidatesSchema.parse(body);

      // Verify all candidates exist and belong to company
      const candidates = await prisma.candidate.findMany({
        where: { id: { in: parsed.candidateIds }, companyId: auth.companyId },
        select: { id: true },
      });

      if (candidates.length !== parsed.candidateIds.length) {
        return NextResponse.json({ error: 'Some candidates not found' }, { status: 404 });
      }

      const entries = await Promise.all(
        parsed.candidateIds.map(candidateId =>
          prisma.talentPoolEntry.upsert({
            where: { talentPoolId_candidateId: { talentPoolId: id, candidateId } },
            create: {
              talentPoolId: id,
              candidateId,
              addedById: parsed.addedBy || auth.userId,
              notes: parsed.notes,
            },
            update: { notes: parsed.notes },
          })
        )
      );

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'TALENT_POOL_CANDIDATES_ADDED',
          entityType: 'TalentPool',
          entityId: id,
          newValues: { candidateIds: parsed.candidateIds, count: entries.length },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json({ success: true, added: entries.length });
    }

    if (action === 'remove_candidates') {
      const parsed = removeCandidatesSchema.parse(body);

      const deleted = await prisma.talentPoolEntry.deleteMany({
        where: { talentPoolId: id, candidateId: { in: parsed.candidateIds } },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'TALENT_POOL_CANDIDATES_REMOVED',
          entityType: 'TalentPool',
          entityId: id,
          newValues: { candidateIds: parsed.candidateIds, count: deleted.count },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json({ success: true, removed: deleted.count });
    }

    if (action === 'move_candidates') {
      const parsed = moveCandidatesSchema.parse(body);

      // Verify target pool exists
      const targetPool = await prisma.talentPool.findFirst({
        where: { id: parsed.targetPoolId, companyId: auth.companyId },
      });
      if (!targetPool) {
        return NextResponse.json({ error: 'Target talent pool not found' }, { status: 404 });
      }

      // Get existing entries in source pool
      const sourceEntries = await prisma.talentPoolEntry.findMany({
        where: { talentPoolId: id, candidateId: { in: parsed.candidateIds } },
      });

      // Check which candidates already exist in target pool
      const targetEntries = await prisma.talentPoolEntry.findMany({
        where: { talentPoolId: parsed.targetPoolId, candidateId: { in: parsed.candidateIds } },
      });
      const existingInTarget = new Set(targetEntries.map(e => e.candidateId));

      // Move candidates (delete from source, upsert to target)
      const moved = [];
      const skipped = [];

      for (const entry of sourceEntries) {
        if (existingInTarget.has(entry.candidateId)) {
          // Just remove from source
          await prisma.talentPoolEntry.delete({
            where: { talentPoolId_candidateId: { talentPoolId: id, candidateId: entry.candidateId } },
          });
          skipped.push(entry.candidateId);
        } else {
          // Move to target
          await prisma.$transaction([
            prisma.talentPoolEntry.delete({
              where: { talentPoolId_candidateId: { talentPoolId: id, candidateId: entry.candidateId } },
            }),
            prisma.talentPoolEntry.create({
              data: {
                talentPoolId: parsed.targetPoolId,
                candidateId: entry.candidateId,
                addedById: entry.addedById,
                notes: entry.notes,
              },
            }),
          ]);
          moved.push(entry.candidateId);
        }
      }

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'TALENT_POOL_CANDIDATES_MOVED',
          entityType: 'TalentPool',
          entityId: id,
          newValues: { targetPoolId: parsed.targetPoolId, moved, skipped, movedCount: moved.length, skippedCount: skipped.length },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json({ success: true, moved: moved.length, skipped: skipped.length });
    }

    // Regular pool update
    const data = updateTalentPoolSchema.parse(body);

    const updatedPool = await prisma.talentPool.update({
      where: { id },
      data: { ...data },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { entries: true } },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'TALENT_POOL_UPDATED',
        entityType: 'TalentPool',
        entityId: id,
        oldValues: {
          name: pool.name,
          description: pool.description,
          color: pool.color,
          icon: pool.icon,
        },
        newValues: {
          name: updatedPool.name,
          description: updatedPool.description,
          color: updatedPool.color,
          icon: updatedPool.icon,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(updatedPool);
  } catch (error) {
    console.error('[API:talent-pools:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/talent-pools/[id] - Delete talent pool
// ============================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const hardDelete = searchParams.get('hard') === 'true';

    const existing = await prisma.talentPool.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Talent pool not found' }, { status: 404 });
    }

    if (existing.isSystem) {
      return NextResponse.json({ error: 'System talent pools cannot be deleted' }, { status: 403 });
    }

    if (hardDelete) {
      // Hard delete - cascade delete entries
      await prisma.talentPoolEntry.deleteMany({ where: { talentPoolId: id } });
      await prisma.talentPool.delete({ where: { id } });
    } else {
      // No status field on the model; a non-hard delete just verifies and returns
      return NextResponse.json({
        success: true,
        message: 'Talent pool still exists — use ?hard=true to permanently delete it',
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'TALENT_POOL_HARD_DELETED',
        entityType: 'TalentPool',
        entityId: id,
        oldValues: { name: existing.name, description: existing.description, color: existing.color, icon: existing.icon },
        ...(hardDelete ? {} : { newValues: { archived: true } }),
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Talent pool permanently deleted'
    });
  } catch (error) {
    console.error('[API:talent-pools:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}