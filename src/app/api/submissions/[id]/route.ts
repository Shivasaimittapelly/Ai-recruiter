// Individual Submission API - GET, PUT, DELETE for specific submission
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

const updateSubmissionSchema = z.object({
  status: z.enum(SUBMISSION_STATUSES).optional(),
  // Free-form note attached to a status change (stored in statusHistory)
  note: z.string().max(1000).optional(),
  clientId: z.string().min(1).optional(),
  tailoredResumeId: z.string().min(1).optional().nullable(),
  matchScore: z.number().min(0).max(100).optional(),
  submissionRate: z.number().min(0).optional().nullable(),
  rateType: z.string().max(50).optional().nullable(),
  recruiterNotes: z.string().max(5000).optional().nullable(),
  clientFeedback: z.string().max(5000).optional().nullable(),
  interviewDate: z.string().datetime().optional().nullable(),
  interviewType: z.string().max(100).optional().nullable(),
  interviewers: z.array(z.string().max(200)).max(20).optional(),
  interviewFeedback: z.string().max(10000).optional().nullable(),
  offerDate: z.string().datetime().optional().nullable(),
  offerAmount: z.number().min(0).optional().nullable(),
  offerDetails: z.string().max(2000).optional().nullable(),
  offerExpiry: z.string().datetime().optional().nullable(),
  placementDate: z.string().datetime().optional().nullable(),
  startDate: z.string().datetime().optional().nullable(),
});

// Valid status transitions
const VALID_TRANSITIONS: Record<string, string[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['INTERVIEW_SCHEDULED', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW_SCHEDULED: ['INTERVIEWED', 'REJECTED', 'WITHDRAWN'],
  INTERVIEWED: ['OFFER_EXTENDED', 'REJECTED', 'WITHDRAWN'],
  OFFER_EXTENDED: ['OFFER_ACCEPTED', 'OFFER_DECLINED', 'REJECTED', 'WITHDRAWN'],
  OFFER_ACCEPTED: ['PLACED', 'WITHDRAWN'],
  OFFER_DECLINED: ['WITHDRAWN'],
  REJECTED: ['WITHDRAWN'],
  PLACED: [],
  WITHDRAWN: [],
};

const DATE_FIELDS = ['interviewDate', 'offerDate', 'offerExpiry', 'placementDate', 'startDate'] as const;

// ============================================
// GET /api/submissions/[id] - Get submission with full details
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

    const permissionCheck = requirePermission(auth, 'submissions:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const submission = await prisma.submission.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        candidate: {
          select: {
            id: true, firstName: true, lastName: true, email: true, phone: true,
            linkedIn: true, currentLocation: true, jobTitle: true, currentCompany: true,
            totalExperience: true, primarySkill: true, visaStatus: true, availability: true,
            education: true, certifications: true, skills: true,
          },
        },
        jobDescription: {
          select: {
            id: true, title: true, requiredSkills: true, preferredSkills: true,
            responsibilities: true, yearsExperience: true, location: true,
            employmentType: true, education: true, technologies: true,
            aiSummary: true, status: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
        client: {
          select: {
            id: true, name: true, companyName: true, contactPerson: true,
            email: true, phone: true, location: true,
          },
        },
        submittedBy: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
        tailoredResume: {
          select: { id: true, fileName: true, isPrimary: true, versionType: true },
        },
        interviews: {
          orderBy: { scheduledAt: 'desc' },
          include: {
            interviewers: {
              include: {
                user: { select: { id: true, firstName: true, lastName: true, email: true } },
              },
            },
          },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Related activity and candidate notes (Submission has no direct relations to these)
    const [activities, candidateNotes] = await Promise.all([
      prisma.activityLog.findMany({
        where: { entityType: 'Submission', entityId: id, companyId: auth.companyId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.recruiterNote.findMany({
        where: { candidateId: submission.candidateId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          user: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
    ]);

    // Determine valid next statuses
    const validNextStatuses = VALID_TRANSITIONS[submission.status] || [];

    return NextResponse.json({ submission, activities, candidateNotes, validNextStatuses });
  } catch (error) {
    console.error('[API:submissions:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/submissions/[id] - Update submission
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

    const permissionCheck = requirePermission(auth, 'submissions:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateSubmissionSchema.parse(body);

    const existing = await prisma.submission.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    const { note, ...rest } = data;

    // Validate status transition if status is being changed
    if (rest.status && rest.status !== existing.status) {
      const validNext = VALID_TRANSITIONS[existing.status] || [];
      if (!validNext.includes(rest.status)) {
        return NextResponse.json({
          error: `Invalid status transition from ${existing.status} to ${rest.status}`,
          validNextStatuses: validNext,
        }, { status: 400 });
      }
    }

    // Verify client if provided
    if (rest.clientId) {
      const client = await prisma.client.findFirst({
        where: { id: rest.clientId, companyId: auth.companyId },
        select: { id: true },
      });
      if (!client) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 });
      }
    }

    // Verify tailored resume belongs to this candidate if provided
    if (rest.tailoredResumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: rest.tailoredResumeId, candidateId: existing.candidateId },
        select: { id: true },
      });
      if (!resume) {
        return NextResponse.json({ error: 'Resume not found for this candidate' }, { status: 404 });
      }
    }

    // Build update data
    const updateData: any = { ...rest };

    // Convert date strings to Date objects
    for (const field of DATE_FIELDS) {
      if (typeof updateData[field] === 'string') {
        updateData[field] = new Date(updateData[field]);
      }
    }

    // Auto-set dates on transitions
    if (rest.status === 'OFFER_EXTENDED' && !rest.offerDate) {
      updateData.offerDate = new Date();
    }
    if (rest.status === 'PLACED' && !rest.placementDate) {
      updateData.placementDate = new Date();
    }

    // Append to status history on status change
    if (rest.status && rest.status !== existing.status) {
      const historyEntry: any = {
        status: rest.status,
        date: new Date().toISOString(),
        by: auth.userId,
      };
      if (note) historyEntry.notes = note;
      updateData.statusHistory = { push: [historyEntry] };
    }

    const submission = await prisma.submission.update({
      where: { id },
      data: updateData,
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        jobDescription: { select: { id: true, title: true } },
        client: { select: { id: true, name: true } },
      },
    });

    // Create activity log for status change
    if (rest.status && rest.status !== existing.status) {
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          candidateId: existing.candidateId,
          jobDescriptionId: existing.jobDescriptionId,
          action: 'STATUS_CHANGED',
          entityType: 'Submission',
          entityId: id,
          description: `Status changed from ${existing.status} to ${rest.status}`,
          metadata: {
            fromStatus: existing.status,
            toStatus: rest.status,
            note: note || null,
          },
        },
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'SUBMISSION_UPDATED',
        entityType: 'Submission',
        entityId: id,
        oldValues: {
          status: existing.status,
          matchScore: existing.matchScore,
          clientId: existing.clientId,
        },
        newValues: data,
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    // Determine valid next statuses
    const validNextStatuses = VALID_TRANSITIONS[submission.status] || [];

    return NextResponse.json({ submission, validNextStatuses });
  } catch (error) {
    console.error('[API:submissions:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/submissions/[id] - Delete/withdraw submission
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

    const permissionCheck = requirePermission(auth, 'submissions:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const hardDelete = searchParams.get('hard') === 'true';

    const existing = await prisma.submission.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    if (hardDelete) {
      // Hard delete - interviews cascade automatically; clean up unlinked activity rows
      await prisma.activityLog.deleteMany({ where: { entityId: id, entityType: 'Submission' } });
      await prisma.submission.delete({ where: { id } });
    } else {
      // Soft delete - mark as withdrawn
      const historyEntry: any = {
        status: 'WITHDRAWN',
        date: new Date().toISOString(),
        by: auth.userId,
        notes: 'Withdrawn via API',
      };

      await prisma.submission.update({
        where: { id },
        data: {
          status: 'WITHDRAWN',
          statusHistory: { push: [historyEntry] },
        },
      });

      // Create activity
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          candidateId: existing.candidateId,
          jobDescriptionId: existing.jobDescriptionId,
          action: 'SUBMISSION_WITHDRAWN',
          entityType: 'Submission',
          entityId: id,
          description: 'Submission withdrawn',
          metadata: { previousStatus: existing.status },
        },
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'SUBMISSION_UPDATED',
        entityType: 'Submission',
        entityId: id,
        oldValues: { status: existing.status, hardDeleted: hardDelete },
        ...(hardDelete ? {} : { newValues: { status: 'WITHDRAWN' } }),
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, message: hardDelete ? 'Submission permanently deleted' : 'Submission withdrawn' });
  } catch (error) {
    console.error('[API:submissions:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
