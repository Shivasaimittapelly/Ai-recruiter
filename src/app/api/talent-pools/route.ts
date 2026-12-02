// Talent Pools API - Manage talent pools and candidates
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

// TalentPool model has only name/description/color/icon (+isSystem, managed by system)
const createTalentPoolSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#3B82F6'),
  icon: z.string().max(50).optional(),
});

const updateTalentPoolSchema = createTalentPoolSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const addCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1).max(500),
  addedBy: z.string().min(1).optional(),
  notes: z.string().max(1000).optional(),
});

const removeCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1).max(500),
});

// ============================================
// GET /api/talent-pools - List talent pools
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, search, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute queries
    const [pools, total] = await Promise.all([
      prisma.talentPool.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          _count: { select: { entries: true } },
        },
      }),
      prisma.talentPool.count({ where }),
    ]);

    return NextResponse.json({
      talentPools: pools,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[API:talent-pools:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/talent-pools - Create talent pool
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createTalentPoolSchema.parse(body);

    const talentPool = await prisma.talentPool.create({
      data: {
        ...data,
        companyId: auth.companyId,
        createdById: auth.userId,
      },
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
        action: 'TALENT_POOL_CREATED',
        entityType: 'TalentPool',
        entityId: talentPool.id,
        newValues: {
          name: talentPool.name,
          description: talentPool.description,
          color: talentPool.color,
          icon: talentPool.icon,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(talentPool, { status: 201 });
  } catch (error) {
    console.error('[API:talent-pools:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/talent-pools - Bulk operations
// ============================================

export async function PUT(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'talentPools:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { action, poolId, candidateIds, data } = body;

    if (!poolId) {
      return NextResponse.json({ error: 'Pool ID required' }, { status: 400 });
    }

    // Verify pool exists
    const pool = await prisma.talentPool.findFirst({
      where: { id: poolId, companyId: auth.companyId },
    });

    if (!pool) {
      return NextResponse.json({ error: 'Talent pool not found' }, { status: 404 });
    }

    if (action === 'add_candidates') {
      const parsed = addCandidatesSchema.parse({ candidateIds });

      // Verify all candidates exist and belong to company
      const candidates = await prisma.candidate.findMany({
        where: { id: { in: parsed.candidateIds }, companyId: auth.companyId },
        select: { id: true },
      });

      if (candidates.length !== parsed.candidateIds.length) {
        return NextResponse.json({ error: 'Some candidates not found' }, { status: 404 });
      }

      // Add candidates to pool (upsert to handle duplicates)
      const entries = await Promise.all(
        parsed.candidateIds.map(candidateId =>
          prisma.talentPoolEntry.upsert({
            where: { talentPoolId_candidateId: { talentPoolId: poolId, candidateId } },
            create: {
              talentPoolId: poolId,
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
          entityId: poolId,
          newValues: { candidateIds: parsed.candidateIds, count: entries.length },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json({ success: true, added: entries.length });
    }

    if (action === 'remove_candidates') {
      const parsed = removeCandidatesSchema.parse({ candidateIds });

      const deleted = await prisma.talentPoolEntry.deleteMany({
        where: { talentPoolId: poolId, candidateId: { in: parsed.candidateIds } },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'TALENT_POOL_CANDIDATES_REMOVED',
          entityType: 'TalentPool',
          entityId: poolId,
          newValues: { candidateIds: parsed.candidateIds, count: deleted.count },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json({ success: true, removed: deleted.count });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('[API:talent-pools:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}