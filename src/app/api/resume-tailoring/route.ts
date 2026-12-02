// Resume Tailoring API - Trigger and manage resume tailoring
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueResumeTailoring } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const tailorRequestSchema = z.object({
  resumeId: z.string().min(1),
  jobDescriptionId: z.string().min(1),
  options: z.object({
    length: z.enum(['1 Page', '2 Pages', '3 Pages']).default('2 Pages'),
    style: z.enum(['ATS Optimized', 'Professional', 'Technical Executive']).default('ATS Optimized'),
    emphasis: z.enum(['Technical Skills', 'Leadership', 'Achievements', 'Balanced']).default('Balanced'),
    format: z.enum(['PDF', 'DOCX', 'Both']).default('PDF'),
  }).default({
    length: '2 Pages',
    style: 'ATS Optimized',
    emphasis: 'Balanced',
    format: 'PDF',
  }),
});

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  resumeId: z.string().min(1).optional(),
  jobDescriptionId: z.string().min(1).optional(),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// Map UI tailoring status to real Resume parsing status values
const statusToParsingStatus: Record<string, string | string[]> = {
  PENDING: 'UPLOADED',
  PROCESSING: ['PARSING', 'EXTRACTING_SKILLS', 'EXTRACTING_EXPERIENCE', 'GENERATING_EMBEDDINGS', 'CREATING_PROFILE'],
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
};

// ============================================
// GET /api/resume-tailoring - List tailoring jobs
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'resumeTailoring:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, resumeId, jobDescriptionId, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause - tailored resumes are resumes with versionType TAILORED
    const where: any = {
      candidate: { companyId: auth.companyId },
      versionType: 'TAILORED',
    };

    if (resumeId) where.id = resumeId;
    if (jobDescriptionId) where.tailoredSubmissions = { some: { jobDescriptionId } };
    if (status) where.parsingStatus = statusToParsingStatus[status];

    // Get tailored resumes
    const [resumes, total] = await Promise.all([
      prisma.resume.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          candidate: { select: { id: true, firstName: true, lastName: true, email: true, jobTitle: true } },
          tailoredSubmissions: {
            select: {
              id: true,
              status: true,
              createdAt: true,
              jobDescriptionId: true,
              jobDescription: { select: { id: true, title: true } },
            },
          },
        },
      }),
      prisma.resume.count({ where }),
    ]);

    return NextResponse.json({
      tailoringJobs: resumes,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[API:resume-tailoring:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/resume-tailoring - Trigger resume tailoring
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'resumeTailoring:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = tailorRequestSchema.parse(body);

    // Verify resume exists and belongs to company
    const resume = await prisma.resume.findFirst({
      where: { id: data.resumeId, candidate: { companyId: auth.companyId } },
      include: { candidate: true },
    });

    if (!resume) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    if (resume.parsingStatus !== 'COMPLETED') {
      return NextResponse.json({ error: 'Resume must be parsed before tailoring' }, { status: 400 });
    }

    // Verify JD exists and belongs to company
    const jobDescription = await prisma.jobDescription.findFirst({
      where: { id: data.jobDescriptionId, companyId: auth.companyId },
    });

    if (!jobDescription) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    if (!jobDescription.embeddingGeneratedAt) {
      return NextResponse.json({ error: 'Job description not fully analyzed yet' }, { status: 400 });
    }

    // Check if already tailored for this JD
    const existingSubmission = await prisma.submission.findFirst({
      where: {
        tailoredResume: { parentResumeId: data.resumeId },
        jobDescriptionId: data.jobDescriptionId,
      },
      select: { id: true },
    });
    if (existingSubmission) {
      return NextResponse.json({
        error: 'Resume already tailored for this job description',
        resumeId: data.resumeId,
      }, { status: 409 });
    }

    // Enqueue tailoring job
    const job = await enqueueResumeTailoring({
      candidateId: resume.candidateId,
      jobDescriptionId: data.jobDescriptionId,
      companyId: auth.companyId,
      options: data.options,
      userId: auth.userId,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'RESUME_TAILORED',
        entityType: 'Resume',
        entityId: data.resumeId,
        newValues: {
          candidateId: resume.candidateId,
          candidateName: `${resume.candidate.firstName} ${resume.candidate.lastName}`.trim(),
          jobDescriptionId: data.jobDescriptionId,
          jobDescriptionTitle: jobDescription.title,
          options: data.options,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    const jobId = job?.id || `manual-${Date.now()}`;

    return NextResponse.json({
      success: true,
      jobId,
      message: 'Resume tailoring started in background.',
    }, { status: 202 });
  } catch (error) {
    console.error('[API:resume-tailoring:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
