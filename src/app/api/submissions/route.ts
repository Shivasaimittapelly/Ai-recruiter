// Submissions API - Track candidate submissions to clients
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const SUBMISSION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'INTERVIEW_SCHEDULED',
  'INTERVIEWED',
  'OFFER_EXTENDED',
  'OFFER_ACCEPTED',
  'OFFER_DECLINED',
  'PLACED',
  'REJECTED',
  'WITHDRAWN',
] as const;

const createSubmissionSchema = z.object({
  candidateId: z.string().min(1),
  jobDescriptionId: z.string().min(1),
  clientId: z.string().min(1).optional(),
  matchScore: z.number().min(0).max(100).optional(),
  tailoredResumeId: z.string().min(1).optional(),
  submissionRate: z.number().min(0).optional(),
  rateType: z.string().max(50).optional(),
  status: z.enum(SUBMISSION_STATUSES).default('SUBMITTED'),
  recruiterNotes: z.string().max(5000).optional(),
});

const updateSubmissionSchema = createSubmissionSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  candidateId: z.string().min(1).optional(),
  jobDescriptionId: z.string().min(1).optional(),
  clientId: z.string().min(1).optional(),
  status: z.enum(SUBMISSION_STATUSES).optional(),
  submittedById: z.string().min(1).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'matchScore', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================
// GET /api/submissions - List submissions with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'submissions:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, candidateId, jobDescriptionId, clientId, status, submittedById, dateFrom, dateTo, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (candidateId) where.candidateId = candidateId;
    if (jobDescriptionId) where.jobDescriptionId = jobDescriptionId;
    if (clientId) where.clientId = clientId;
    if (status) where.status = status;
    if (submittedById) where.submittedById = submittedById;

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    // Execute queries
    const [submissions, total] = await Promise.all([
      prisma.submission.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true, email: true, phone: true, currentLocation: true, jobTitle: true },
          },
          jobDescription: {
            select: { id: true, title: true, status: true, client: { select: { id: true, name: true, companyName: true } } },
          },
          client: {
            select: { id: true, name: true, companyName: true, email: true },
          },
          submittedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          tailoredResume: {
            select: { id: true, fileName: true, isPrimary: true, versionType: true },
          },
          _count: { select: { interviews: true } },
        },
      }),
      prisma.submission.count({ where }),
    ]);

    return NextResponse.json({
      submissions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[API:submissions:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/submissions - Create submission
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'submissions:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createSubmissionSchema.parse(body);

    // Verify candidate exists
    const candidate = await prisma.candidate.findFirst({
      where: { id: data.candidateId, companyId: auth.companyId },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }
    const candidateName = `${candidate.firstName} ${candidate.lastName}`.trim();

    // Verify JD exists
    const jobDescription = await prisma.jobDescription.findFirst({
      where: { id: data.jobDescriptionId, companyId: auth.companyId },
      select: { id: true, title: true, clientId: true },
    });
    if (!jobDescription) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    // Resolve client: explicit, else JD's client
    let clientId = data.clientId;
    if (!clientId && jobDescription.clientId) {
      clientId = jobDescription.clientId;
    }
    if (clientId) {
      const client = await prisma.client.findFirst({
        where: { id: clientId, companyId: auth.companyId },
        select: { id: true },
      });
      if (!client) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 });
      }
    } else {
      return NextResponse.json({ error: 'Client is required (provide clientId or use a JD with a client)' }, { status: 400 });
    }

    // Verify tailored resume if provided
    if (data.tailoredResumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: data.tailoredResumeId, candidateId: data.candidateId },
        select: { id: true },
      });
      if (!resume) {
        return NextResponse.json({ error: 'Resume not found for this candidate' }, { status: 404 });
      }
    } else {
      // Default to the candidate's primary resume
      const primaryResume = await prisma.resume.findFirst({
        where: { candidateId: data.candidateId, isPrimary: true },
        select: { id: true },
      });
      if (primaryResume) {
        data.tailoredResumeId = primaryResume.id;
      }
    }

    // Check for existing submission for same candidate-JD
    const existing = await prisma.submission.findFirst({
      where: {
        candidateId: data.candidateId,
        jobDescriptionId: data.jobDescriptionId,
        companyId: auth.companyId,
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({
        error: 'Candidate already submitted for this job description',
        existingSubmissionId: existing.id,
      }, { status: 409 });
    }

    // Initial status history entry
    const statusHistory: any[] = [{
      status: data.status,
      date: new Date().toISOString(),
      by: auth.userId,
      notes: 'Submission created',
    }];

    // Create submission
    const submission = await prisma.submission.create({
      data: {
        candidateId: data.candidateId,
        jobDescriptionId: data.jobDescriptionId,
        clientId,
        submittedById: auth.userId,
        matchScore: data.matchScore ?? 0,
        tailoredResumeId: data.tailoredResumeId,
        submissionRate: data.submissionRate,
        rateType: data.rateType,
        status: data.status,
        recruiterNotes: data.recruiterNotes,
        statusHistory,
        companyId: auth.companyId,
      },
    });

    // Create initial activity
    await prisma.activityLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        candidateId: data.candidateId,
        jobDescriptionId: data.jobDescriptionId,
        action: 'SUBMISSION_CREATED',
        entityType: 'Submission',
        entityId: submission.id,
        description: `Candidate ${candidateName} submitted for ${jobDescription.title}`,
        metadata: { status: submission.status },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'SUBMISSION_CREATED',
        entityType: 'Submission',
        entityId: submission.id,
        newValues: {
          candidateId: data.candidateId,
          candidateName,
          jobDescriptionId: data.jobDescriptionId,
          jobTitle: jobDescription.title,
          clientId,
          status: data.status,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    // Return with relations
    const createdSubmission = await prisma.submission.findUnique({
      where: { id: submission.id },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        jobDescription: { select: { id: true, title: true } },
        client: { select: { id: true, name: true } },
        tailoredResume: { select: { id: true, fileName: true } },
      },
    });

    return NextResponse.json(createdSubmission, { status: 201 });
  } catch (error) {
    console.error('[API:submissions:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
