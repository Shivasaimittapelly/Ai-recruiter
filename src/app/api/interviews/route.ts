// Interviews API - Manage interview scheduling
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createInterviewSchema = z.object({
  submissionId: z.string().uuid(),
  type: z.enum(['PHONE_SCREEN', 'VIDEO_CALL', 'ONSITE', 'TECHNICAL', 'MANAGER', 'FINAL', 'OTHER']),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(15).max(480).default(60),
  timezone: z.string().default('UTC'),
  location: z.string().max(500).optional(),
  meetingLink: z.string().url().optional().or(z.literal('')),
  interviewers: z.array(z.string().uuid()).min(1).max(10),
  notes: z.string().max(2000).optional(),
  reminders: z.array(z.object({
    minutesBefore: z.number().int().min(1),
    type: z.enum(['EMAIL', 'SLACK', 'SMS', 'PUSH']).default('EMAIL'),
  })).optional(),
});

const updateInterviewSchema = createInterviewSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  submissionId: z.string().uuid().optional(),
  candidateId: z.string().uuid().optional(),
  interviewerId: z.string().uuid().optional(),
  type: z.enum(['PHONE_SCREEN', 'VIDEO_CALL', 'ONSITE', 'TECHNICAL', 'MANAGER', 'FINAL', 'OTHER']).optional(),
  status: z.enum(['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW']).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['scheduledAt', 'createdAt', 'updatedAt', 'status']).default('scheduledAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

const bulkUpdateSchema = z.object({
  interviewIds: z.array(z.string().uuid()).min(1).max(50),
  action: z.enum(['confirm', 'cancel', 'reschedule', 'complete', 'no_show']),
  newScheduledAt: z.string().datetime().optional(),
  note: z.string().max(1000).optional(),
});

// ============================================
// GET /api/interviews - List interviews with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'interviews:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, submissionId, candidateId, interviewerId, type, status, dateFrom, dateTo, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      submission: { companyId: auth.companyId },
    };

    if (submissionId) where.submissionId = submissionId;
    if (candidateId) where.submission = { ...where.submission, candidateId };
    if (interviewerId) where.interviewers = { some: { userId: interviewerId } };
    if (type) where.type = type;
    if (status) where.status = status;

    if (dateFrom || dateTo) {
      where.scheduledAt = {};
      if (dateFrom) where.scheduledAt.gte = new Date(dateFrom);
      if (dateTo) where.scheduledAt.lte = new Date(dateTo);
    }

    // Execute queries
    const [interviews, total] = await Promise.all([
      prisma.interview.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          submission: {
            select: {
              id: true,
              status: true,
              candidate: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, jobTitle: true } },
              jobDescription: { select: { id: true, title: true } },
              client: { select: { id: true, name: true, companyName: true } },
            },
          },
          interviewers: {
            include: {
              user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
            },
          },
          feedback: {
            include: { interviewer: { select: { id: true, firstName: true, lastName: true, email: true } } },
          },
          _count: { select: { feedback: true } },
        },
      }),
      prisma.interview.count({ where }),
    ]);

    return NextResponse.json({
      interviews,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[API:interviews:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/interviews - Create interview
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'interviews:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createInterviewSchema.parse(body);

    // Verify submission exists
    const submission = await prisma.submission.findFirst({
      where: { id: data.submissionId, companyId: auth.companyId },
      include: { candidate: true, jobDescription: true },
    });

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Verify all interviewers exist and belong to company
    const interviewers = await prisma.user.findMany({
      where: { id: { in: data.interviewers }, companyId: auth.companyId },
      select: { id: true },
    });

    if (interviewers.length !== data.interviewers.length) {
      return NextResponse.json({ error: 'Some interviewers not found' }, { status: 404 });
    }

    // Check for scheduling conflicts
    const conflicts = await prisma.interview.findMany({
      where: {
        interviewers: { some: { userId: { in: data.interviewers } } },
        status: { in: ['SCHEDULED', 'CONFIRMED'] },
        OR: [
          {
            scheduledAt: { lt: new Date(new Date(data.scheduledAt).getTime() + data.durationMinutes * 60000) },
            AND: { scheduledAt: { gte: new Date(data.scheduledAt) } },
          },
          {
            scheduledAt: { lte: new Date(data.scheduledAt) },
            AND: {
              scheduledAt: { gt: new Date(new Date(data.scheduledAt).getTime() - data.durationMinutes * 60000) },
            },
          },
        ],
      },
      include: { interviewers: { select: { userId: true } } },
    });

    const conflictingInterviewers = new Set<string>();
    for (const conflict of conflicts) {
      for (const i of conflict.interviewers) {
        if (data.interviewers.includes(i.userId)) {
          conflictingInterviewers.add(i.userId);
        }
      }
    }

    if (conflictingInterviewers.size > 0) {
      const conflictUsers = await prisma.user.findMany({
        where: { id: { in: Array.from(conflictingInterviewers) } },
        select: { id: true, firstName: true, lastName: true, email: true },
      });
      return NextResponse.json({
        error: 'Scheduling conflict detected',
        conflicts: conflictUsers,
      }, { status: 409 });
    }

    // Create interview
    const interview = await prisma.interview.create({
      data: {
        submissionId: data.submissionId,
        type: data.type,
        title: data.title,
        description: data.description,
        scheduledAt: new Date(data.scheduledAt),
        durationMinutes: data.durationMinutes,
        timezone: data.timezone,
        location: data.location,
        meetingLink: data.meetingLink || null,
        notes: data.notes,
        companyId: auth.companyId,
        createdById: auth.userId,
        interviewers: {
          create: data.interviewers.map(userId => ({
            userId,
            status: 'PENDING' as const,
          })),
        },
      },
      include: {
        submission: {
          select: {
            candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
            jobDescription: { select: { id: true, title: true } },
          },
        },
        interviewers: {
          include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
        },
      },
    });

    // Create reminders if provided
    if (data.reminders && data.reminders.length > 0) {
      await prisma.interviewReminder.createMany({
        data: data.reminders.map(r => ({
          interviewId: interview.id,
          minutesBefore: r.minutesBefore,
          type: r.type,
          sentAt: null,
        })),
      });
    }

    // Create activity log
    await prisma.activityLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        entityType: 'Interview',
        entityId: interview.id,
        action: 'INTERVIEW_SCHEDULED',
        description: `Interview "${interview.title}" scheduled for ${submission.candidate.firstName} ${submission.candidate.lastName} - ${submission.jobDescription.title}`,
        metadata: {
          type: interview.type,
          scheduledAt: interview.scheduledAt,
          durationMinutes: interview.durationMinutes,
          interviewerCount: interview.interviewers.length,
        },
      },
    });

    // Create notifications for interviewers
    await prisma.notification.createMany({
      data: data.interviewers.map(userId => ({
        companyId: auth.companyId,
        userId,
        type: 'INTERVIEW_SCHEDULED',
        title: 'New Interview Scheduled',
        message: `You have been added as an interviewer for "${interview.title}" on ${new Date(interview.scheduledAt).toLocaleString()}`,
        data: { entityType: 'Interview', entityId: interview.id, actionUrl: `/interviews/${interview.id}` },
      })),
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'INTERVIEW_CREATED',
        entityType: 'Interview',
        entityId: interview.id,
        newValues: {
          submissionId: data.submissionId,
          type: data.type,
          title: data.title,
          scheduledAt: data.scheduledAt,
          durationMinutes: data.durationMinutes,
          interviewerCount: data.interviewers.length,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(interview, { status: 201 });
  } catch (error) {
    console.error('[API:interviews:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/interviews - Bulk operations
// ============================================

export async function PUT(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'interviews:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = bulkUpdateSchema.parse(body);

    const interviews = await prisma.interview.findMany({
      where: { id: { in: data.interviewIds }, companyId: auth.companyId },
      include: { interviewers: { include: { user: true } } },
    });

    if (interviews.length !== data.interviewIds.length) {
      return NextResponse.json({ error: 'Some interviews not found' }, { status: 404 });
    }

    const results = [];

    for (const interview of interviews) {
      let updatedInterview;
      let activityType = '';
      let activityDesc = '';

      switch (data.action) {
        case 'confirm':
          updatedInterview = await prisma.interview.update({
            where: { id: interview.id },
            data: { status: 'CONFIRMED', updatedAt: new Date() },
          });
          activityType = 'INTERVIEW_CONFIRMED';
          activityDesc = `Interview confirmed`;
          break;

        case 'cancel':
          updatedInterview = await prisma.interview.update({
            where: { id: interview.id },
            data: { status: 'CANCELLED', updatedAt: new Date() },
          });
          activityType = 'INTERVIEW_CANCELLED';
          activityDesc = `Interview cancelled${data.note ? `: ${data.note}` : ''}`;
          break;

        case 'reschedule':
          if (!data.newScheduledAt) {
            return NextResponse.json({ error: 'New scheduled time required for reschedule' }, { status: 400 });
          }
          updatedInterview = await prisma.interview.update({
            where: { id: interview.id },
            data: {
              status: 'RESCHEDULED',
              scheduledAt: new Date(data.newScheduledAt),
              updatedAt: new Date(),
            },
          });
          activityType = 'INTERVIEW_RESCHEDULED';
          activityDesc = `Interview rescheduled to ${new Date(data.newScheduledAt).toLocaleString()}${data.note ? `: ${data.note}` : ''}`;
          break;

        case 'complete':
          updatedInterview = await prisma.interview.update({
            where: { id: interview.id },
            data: { status: 'COMPLETED', updatedAt: new Date() },
          });
          activityType = 'INTERVIEW_COMPLETED';
          activityDesc = `Interview completed`;
          break;

        case 'no_show':
          updatedInterview = await prisma.interview.update({
            where: { id: interview.id },
            data: { status: 'NO_SHOW', updatedAt: new Date() },
          });
          activityType = 'INTERVIEW_NO_SHOW';
          activityDesc = `Candidate no-show`;
          break;
      }

      // Create activity log
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: interview.id,
          action: activityType,
          description: activityDesc,
          metadata: { action: data.action, note: data.note },
        },
      });

      results.push({ id: interview.id, status: updatedInterview.status });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'INTERVIEWS_BULK_UPDATED',
        entityType: 'Interview',
        entityId: data.interviewIds[0],
        newValues: { action: data.action, interviewIds: data.interviewIds, count: results.length },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error('[API:interviews:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}