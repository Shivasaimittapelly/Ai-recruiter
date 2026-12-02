// Individual Candidate API - GET, PUT, DELETE for specific candidate
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueResumeParsing, enqueueEmbeddingGeneration } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateCandidateSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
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
  source: z.enum(['MANUAL', 'UPLOAD', 'LINKEDIN', 'JOB_BOARD', 'REFERRAL', 'OTHER']).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'ON_HOLD', 'PLACED']).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(5000).optional(),
});

// ============================================
// GET /api/candidates/[id] - Get candidate with full details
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

    const permissionCheck = requirePermission(auth, 'candidates:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const candidate = await prisma.candidate.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        resumes: {
          orderBy: { version: 'desc' },
          take: 10,
          select: {
            id: true,
            fileName: true,
            originalName: true,
            mimeType: true,
            fileSize: true,
            version: true,
            versionType: true,
            versionLabel: true,
            parsingStatus: true,
            qualityScore: true,
            atsScore: true,
            isPrimary: true,
            createdAt: true,
            extractedData: true,
          },
        },
        submissions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            jobDescription: {
              select: { id: true, title: true, status: true },
            },
          },
        },
        talentPoolEntries: {
          include: {
            talentPool: {
              select: { id: true, name: true },
            },
          },
        },
        recruiterNotes: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        reminders: {
          where: { completedAt: null },
          orderBy: { dueDate: 'asc' },
          take: 5,
        },
        _count: {
          select: { resumes: true, submissions: true, recruiterNotes: true },
        },
      },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    return NextResponse.json(candidate);
  } catch (error) {
    console.error('[API:candidates:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/candidates/[id] - Update candidate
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

    const permissionCheck = requirePermission(auth, 'candidates:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateCandidateSchema.parse(body);

    // Check if candidate exists and belongs to company
    const existing = await prisma.candidate.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    // Check for duplicate email (if email is being changed)
    if (data.email && data.email !== existing.email) {
      const duplicate = await prisma.candidate.findFirst({
        where: { companyId: auth.companyId, email: data.email, NOT: { id } },
      });
      if (duplicate) {
        return NextResponse.json({ error: 'Candidate with this email already exists' }, { status: 409 });
      }
    }

    const updateData: Record<string, unknown> = {
      ...data,
      education: undefined, // Json[] field - handled separately if needed
      certifications: undefined, // Json[] field - handled separately if needed
      employmentType: undefined, // EmploymentType[] field
      tags: undefined, // String[] field
      secondarySkills: undefined, // String[] field
      previousCompanies: undefined, // String[] field
      workAuthorization: undefined, // String[] field
    };

    // Remove undefined values
    (Object.keys(updateData) as string[]).forEach(key => updateData[key] === undefined && delete updateData[key]);

    const candidate = await prisma.candidate.update({
      where: { id },
      data: updateData,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'CANDIDATE_UPDATED',
        entityType: 'Candidate',
        entityId: id,
        oldValues: {
          firstName: existing.firstName,
          lastName: existing.lastName,
          email: existing.email,
          jobTitle: existing.jobTitle,
          status: existing.status,
        },
        newValues: {
          firstName: candidate.firstName,
          lastName: candidate.lastName,
          email: candidate.email,
          jobTitle: candidate.jobTitle,
          status: candidate.status,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(candidate);
  } catch (error) {
    console.error('[API:candidates:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/candidates/[id] - Archive candidate (soft delete)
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

    const permissionCheck = requirePermission(auth, 'candidates:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const existing = await prisma.candidate.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    // Soft delete - archive instead of hard delete
    const candidate = await prisma.candidate.update({
      where: { id },
      data: {
        status: 'ARCHIVED',
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'CANDIDATE_DELETED',
        entityType: 'Candidate',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { status: 'ARCHIVED' },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, message: 'Candidate archived' });
  } catch (error) {
    console.error('[API:candidates:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}