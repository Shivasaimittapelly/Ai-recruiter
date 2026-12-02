// Job Descriptions API - CRUD operations for JD management
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueJDAnalysis, enqueueEmbeddingGeneration } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createJDSchema = z.object({
  title: z.string().min(1).max(300),
  rawText: z.string().min(10).max(50000),
  clientId: z.string().uuid().optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CONTRACT_TO_HIRE', 'REMOTE', 'HYBRID', 'ON_SITE']).optional(),
  location: z.string().max(200).optional(),
  yearsExperience: z.string().max(200).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ON_HOLD', 'CLOSED', 'ARCHIVED']).optional(),
});

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ON_HOLD', 'CLOSED', 'ARCHIVED']).optional(),
  clientId: z.string().uuid().optional(),
  sortBy: z.enum(['title', 'createdAt', 'updatedAt', 'status']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================
// GET /api/job-descriptions - List JDs with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'jobDescriptions:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, search, status, clientId, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (status) where.status = status;
    if (clientId) where.clientId = clientId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { aiSummary: { contains: search, mode: 'insensitive' } },
        { requiredSkills: { hasSome: [search] } },
        { technologies: { hasSome: [search] } },
        { originalText: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute queries
    const [jobDescriptions, total] = await Promise.all([
      prisma.jobDescription.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        select: {
          id: true,
          title: true,
          aiSummary: true,
          requiredSkills: true,
          preferredSkills: true,
          yearsExperience: true,
          technologies: true,
          employmentType: true,
          location: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          client: {
            select: { id: true, name: true },
          },
          _count: {
            select: { matches: true, submissions: true },
          },
        },
      }),
      prisma.jobDescription.count({ where }),
    ]);

    return NextResponse.json({
      jobDescriptions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[API:job-descriptions:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/job-descriptions - Create JD
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'jobDescriptions:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createJDSchema.parse(body);

    // Verify client exists if provided
    if (data.clientId) {
      const client = await prisma.client.findFirst({
        where: { id: data.clientId, companyId: auth.companyId },
      });
      if (!client) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 });
      }
    }

    const { rawText, employmentType, ...rest } = data;

    const jobDescription = await prisma.jobDescription.create({
      data: {
        ...rest,
        originalText: rawText,
        employmentType: employmentType ? [employmentType] : [],
        companyId: auth.companyId,
        createdById: auth.userId,
        requiredSkills: [],
        preferredSkills: [],
        responsibilities: [],
        technologies: [],
        certifications: [],
        workAuthorization: [],
        niceToHave: [],
        status: data.status || 'DRAFT',
      },
    });

    // Enqueue JD analysis job
    await enqueueJDAnalysis({
      jobDescriptionId: jobDescription.id,
      companyId: auth.companyId,
      rawText,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'JD_CREATED',
        entityType: 'JobDescription',
        entityId: jobDescription.id,
        newValues: {
          title: jobDescription.title,
          status: jobDescription.status,
          clientId: jobDescription.clientId,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      jobDescription: {
        id: jobDescription.id,
        title: jobDescription.title,
        status: jobDescription.status,
        message: 'Job description created. AI analysis started in background.',
      },
    }, { status: 201 });
  } catch (error) {
    console.error('[API:job-descriptions:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
