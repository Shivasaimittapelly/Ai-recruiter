// Individual Job Description API - GET, PUT, DELETE for specific JD
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueJDAnalysis, enqueueEmbeddingGeneration, enqueueAIMatching } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateJDSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  originalText: z.string().min(10).max(50000).optional(),
  requiredSkills: z.array(z.string()).optional(),
  preferredSkills: z.array(z.string()).optional(),
  niceToHave: z.array(z.string()).optional(),
  responsibilities: z.array(z.string()).optional(),
  technologies: z.array(z.string()).optional(),
  yearsExperience: z.string().max(200).optional(),
  education: z.string().max(1000).optional(),
  certifications: z.array(z.string()).optional(),
  workAuthorization: z.array(z.string()).optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CONTRACT_TO_HIRE', 'INTERNSHIP']).optional(),
  location: z.string().max(200).optional(),
  clientId: z.string().uuid().optional().nullable(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ON_HOLD', 'CLOSED', 'ARCHIVED']).optional(),
});

const reanalyzeSchema = z.object({
  rawText: z.string().min(10).max(50000),
});

// ============================================
// GET /api/job-descriptions/[id] - Get JD with full details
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

    const permissionCheck = requirePermission(auth, 'jobDescriptions:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const jobDescription = await prisma.jobDescription.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        client: {
          select: { id: true, name: true, companyName: true },
        },
        matches: {
          orderBy: { matchedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            matchStatus: true,
            matchScore: true,
            matchedAt: true,
            candidate: {
              select: { id: true, firstName: true, lastName: true, jobTitle: true },
            },
          },
        },
        submissions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            candidate: {
              select: { id: true, firstName: true, lastName: true, email: true, jobTitle: true },
            },
          },
        },
        _count: {
          select: { matches: true, submissions: true },
        },
      },
    });

    if (!jobDescription) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    return NextResponse.json(jobDescription);
  } catch (error) {
    console.error('[API:job-descriptions:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/job-descriptions/[id] - Update JD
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

    const permissionCheck = requirePermission(auth, 'jobDescriptions:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateJDSchema.parse(body);

    // Check if JD exists and belongs to company
    const existing = await prisma.jobDescription.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    // Verify client if provided
    if (data.clientId) {
      const client = await prisma.client.findFirst({
        where: { id: data.clientId, companyId: auth.companyId },
      });
      if (!client) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 });
      }
    }

    // Prepare update data
    const updateData: any = { ...data, updatedAt: new Date() };

    // If originalText is provided, reset analysis state for re-analysis
    if (updateData.originalText !== undefined) {
      updateData.status = 'DRAFT';
      updateData.aiSummary = null;
      updateData.aiAnalysis = null;
      updateData.embeddingModel = null;
      updateData.embeddingGeneratedAt = null;
    }

    const jobDescription = await prisma.jobDescription.update({
      where: { id },
      data: updateData,
    });

    // If originalText was updated, enqueue re-analysis
    if (data.originalText) {
      await enqueueJDAnalysis({
        jobDescriptionId: id,
        companyId: auth.companyId,
        rawText: data.originalText,
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'JD_UPDATED',
        entityType: 'JobDescription',
        entityId: id,
        oldValues: {
          title: existing.title,
          status: existing.status,
          clientId: existing.clientId,
        },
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
      jobDescription,
      message: data.originalText ? 'Job description updated. AI analysis restarted.' : 'Job description updated.',
    });
  } catch (error) {
    console.error('[API:job-descriptions:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/job-descriptions/[id] - Archive JD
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

    const permissionCheck = requirePermission(auth, 'jobDescriptions:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const existing = await prisma.jobDescription.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    // Soft delete - archive
    const jobDescription = await prisma.jobDescription.update({
      where: { id },
      data: {
        status: 'ARCHIVED',
        updatedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'JD_UPDATED',
        entityType: 'JobDescription',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { status: 'ARCHIVED' },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, message: 'Job description archived' });
  } catch (error) {
    console.error('[API:job-descriptions:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}