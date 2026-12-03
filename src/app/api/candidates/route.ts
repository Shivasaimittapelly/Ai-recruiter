// Candidates API - CRUD operations for candidate management
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission, AuthContext } from '@/lib/auth';
import { enqueueResumeParsing, enqueueEmbeddingGeneration } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createCandidateSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().max(50).optional(),
  linkedIn: z.string().url().optional().or(z.literal('')),
  currentLocation: z.string().max(200).optional(),
  preferredLocation: z.string().max(200).optional(),
  jobTitle: z.string().max(200).optional(),
  summary: z.string().max(5000).optional(),
  totalExperience: z.number().min(0).max(50).optional(),
  primarySkill: z.string().max(100).optional(),
  currentCompany: z.string().max(200).optional(),
  education: z.string().max(1000).optional(),
  certifications: z.array(z.string()).optional(),
  secondarySkills: z.array(z.string()).optional(),
  source: z.enum(['MANUAL', 'UPLOAD', 'LINKEDIN', 'JOB_BOARD', 'REFERRAL', 'OTHER']).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'ON_HOLD', 'PLACED']).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(5000).optional(),
});

const updateCandidateSchema = createCandidateSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'ON_HOLD', 'PLACED']).optional(),
  skills: z.string().optional(), // comma-separated
  minExperience: z.coerce.number().min(0).optional(),
  maxExperience: z.coerce.number().min(0).optional(),
  primarySkill: z.string().optional(),
  sortBy: z.enum(['firstName', 'lastUpdated', 'dateAdded', 'totalExperience', 'qualityScore']).default('lastUpdated'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================
// GET /api/candidates - List candidates with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'candidates:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, search, status, skills, minExperience, maxExperience, primarySkill, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (status) where.status = status;
    if (primarySkill) where.primarySkill = { contains: primarySkill, mode: 'insensitive' };
    if (minExperience !== undefined || maxExperience !== undefined) {
      where.totalExperience = {};
      if (minExperience !== undefined) where.totalExperience.gte = minExperience;
      if (maxExperience !== undefined) where.totalExperience.lte = maxExperience;
    }
    if (skills) {
      const skillList = skills.split(',').map(s => s.trim());
      where.secondarySkills = { hasSome: skillList };
    }
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { jobTitle: { contains: search, mode: 'insensitive' } },
        { currentCompany: { contains: search, mode: 'insensitive' } },
        { primarySkill: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute queries
    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          linkedIn: true,
          currentLocation: true,
          preferredLocation: true,
          jobTitle: true,
          totalExperience: true,
          primarySkill: true,
          currentCompany: true,
          education: true,
          certifications: true,
          source: true,
          status: true,
          tags: true,
          dateAdded: true,
          lastUpdated: true,
          _count: {
            select: { resumes: true, submissions: true, talentPoolEntries: true },
          },
        },
      }),
      prisma.candidate.count({ where }),
    ]);

    return NextResponse.json({
      candidates,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[API:candidates:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/candidates - Create candidate
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'candidates:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createCandidateSchema.parse(body);

    // Check for duplicate email
    if (data.email) {
      const existing = await prisma.candidate.findFirst({
        where: { companyId: auth.companyId, email: data.email },
      });
      if (existing) {
        return NextResponse.json({ error: 'Candidate with this email already exists' }, { status: 409 });
      }
    }

    const candidate = await prisma.candidate.create({
      data: {
        ...data,
        companyId: auth.companyId,
        createdById: auth.userId,
        secondarySkills: data.secondarySkills || [],
        certifications: data.certifications || [],
        tags: data.tags || [],
        status: data.status || 'ACTIVE',
        source: data.source || 'MANUAL',
        education: data.education ? JSON.parse(data.education) : [],
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'CANDIDATE_CREATED',
        entityType: 'Candidate',
        entityId: candidate.id,
        newValues: { firstName: candidate.firstName, lastName: candidate.lastName, email: candidate.email },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(candidate, { status: 201 });
  } catch (error) {
    console.error('[API:candidates:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}