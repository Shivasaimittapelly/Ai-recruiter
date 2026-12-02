// Individual Interview API - GET, PUT, DELETE for specific interview
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateInterviewSchema = z.object({
  type: z.enum(['PHONE_SCREEN', 'VIDEO_CALL', 'ONSITE', 'TECHNICAL', 'MANAGER', 'FINAL', 'OTHER']).optional(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(15).max(480).optional(),
  timezone: z.string().optional(),
  location: z.string().max(500).optional(),
  meetingLink: z.string().url().optional().or(z.literal('')),
  interviewers: z.array(z.string().uuid()).min(1).max(10).optional(),
  status: z.enum(['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW']).optional(),
  notes: z.string().max(2000).optional(),
  feedback: z.object({
    interviewerId: z.string().uuid(),
    overallRating: z.enum(['STRONG_NO_HIRE', 'NO_HIRE', 'NEUTRAL', 'HIRE', 'STRONG_HIRE']),
    strengths: z.string().max(5000).optional(),
    weaknesses: z.string().max(5000).optional(),
    comments: z.string().max(5000).optional(),
    technicalScore: z.number().int().min(1).max(5).optional(),
    communicationScore: z.number().int().min(1).max(5).optional(),
    cultureFitScore: z.number().int().min(1).max(5).optional(),
    hireRecommendation: z.boolean().optional(),
  }).optional(),
});

const rescheduleSchema = z.object({
  scheduledAt: z.string().datetime(),
  note: z.string().max(1000).optional(),
  notifyInterviewers: z.boolean().default(true),
});

const addFeedbackSchema = z.object({
  interviewerId: z.string().uuid(),
  overallRating: z.enum(['STRONG_NO_HIRE', 'NO_HIRE', 'NEUTRAL', 'HIRE', 'STRONG_HIRE']),
  strengths: z.string().max(5000).optional(),
  weaknesses: z.string().max(5000).optional(),
  comments: z.string().max(5000).optional(),
  technicalScore: z.number().int().min(1).max(5).optional(),
  communicationScore: z.number().int().min(1).max(5).optional(),
  cultureFitScore: z.number().int().min(1).max(5).optional(),
  hireRecommendation: z.boolean().optional(),
});

const updateInterviewerSchema = z.object({
  interviewerId: z.string().uuid(),
  status: z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'TENTATIVE']),
});

// ============================================
// GET /api/interviews/[id] - Get interview with full details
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

    const permissionCheck = requirePermission(auth, 'interviews:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const interview = await prisma.interview.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        submission: {
          include: {
            candidate: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                linkedIn: true,
                currentLocation: true,
                totalExperience: true,
                primarySkill: true,
                secondarySkills: true,
                currentCompany: true,
                jobTitle: true,
                resumes: { where: { isPrimary: true }, take: 1, select: { id: true, filePath: true, fileName: true } },
              },
            },
            jobDescription: {
              select: {
                id: true,
                title: true,
                requiredSkills: true,
                preferredSkills: true,
                certifications: true,
                responsibilities: true,
                technologies: true,
                employmentType: true,
                location: true,
                yearsExperience: true,
                aiSummary: true,
              },
            },
            client: { select: { id: true, name: true, companyName: true, email: true, phone: true } },
          },
        },
        interviewers: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
          },
        },
        feedback: {
          include: { interviewer: { select: { id: true, firstName: true, lastName: true, email: true } } },
          orderBy: { createdAt: 'desc' },
        },
        reminders: {
          orderBy: { minutesBefore: 'asc' },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }

    // Calculate aggregate feedback
    const ratingValues: Record<string, number> = { STRONG_NO_HIRE: 1, NO_HIRE: 2, NEUTRAL: 3, HIRE: 4, STRONG_HIRE: 5 };
    const feedbackStats = interview.feedback.length > 0 ? {
      averageRating: interview.feedback.reduce((sum, f) => sum + (ratingValues[f.overallRating] || 0), 0) / interview.feedback.length,
      recommendations: interview.feedback.reduce((acc, f) => {
        acc[f.overallRating] = (acc[f.overallRating] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      averageTechnical: interview.feedback.filter(f => f.technicalScore).reduce((sum, f) => sum + (f.technicalScore || 0), 0) / interview.feedback.filter(f => f.technicalScore).length || 0,
      averageCommunication: interview.feedback.filter(f => f.communicationScore).reduce((sum, f) => sum + (f.communicationScore || 0), 0) / interview.feedback.filter(f => f.communicationScore).length || 0,
      averageCulturalFit: interview.feedback.filter(f => f.cultureFitScore).reduce((sum, f) => sum + (f.cultureFitScore || 0), 0) / interview.feedback.filter(f => f.cultureFitScore).length || 0,
    } : null;

    return NextResponse.json({ interview, feedbackStats });
  } catch (error) {
    console.error('[API:interviews:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/interviews/[id] - Update interview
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

    const permissionCheck = requirePermission(auth, 'interviews:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const body = await request.json();

    const existing = await prisma.interview.findFirst({
      where: { id, companyId: auth.companyId },
      include: { interviewers: { include: { user: true } }, submission: { include: { candidate: true, jobDescription: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }

    // Handle specific actions
    if (action === 'reschedule') {
      const parsed = rescheduleSchema.parse(body);

      // Check for conflicts
      if (parsed.notifyInterviewers) {
        const interviewerIds = existing.interviewers.map(i => i.userId);
        const conflicts = await prisma.interview.findMany({
          where: {
            id: { not: id },
            interviewers: { some: { userId: { in: interviewerIds } } },
            status: { in: ['SCHEDULED', 'CONFIRMED'] },
            OR: [
              {
                scheduledAt: { lt: new Date(new Date(parsed.scheduledAt).getTime() + existing.durationMinutes * 60000) },
                AND: { scheduledAt: { gte: new Date(parsed.scheduledAt) } },
              },
              {
                scheduledAt: { lte: new Date(parsed.scheduledAt) },
                AND: {
                  scheduledAt: { gt: new Date(new Date(parsed.scheduledAt).getTime() - existing.durationMinutes * 60000) },
                },
              },
            ],
          },
          include: { interviewers: { select: { userId: true } } },
        });

        const conflictingInterviewers = new Set<string>();
        for (const conflict of conflicts) {
          for (const i of conflict.interviewers) {
            if (interviewerIds.includes(i.userId)) {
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
      }

      const updated = await prisma.interview.update({
        where: { id },
        data: {
          scheduledAt: new Date(parsed.scheduledAt),
          status: 'RESCHEDULED',
          updatedAt: new Date(),
        },
        include: { interviewers: { include: { user: true } } },
      });

      // Create activity
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: id,
          action: 'INTERVIEW_RESCHEDULED',
          description: `Interview rescheduled to ${new Date(parsed.scheduledAt).toLocaleString()}${parsed.note ? `: ${parsed.note}` : ''}`,
          metadata: { fromTime: existing.scheduledAt, toTime: parsed.scheduledAt, note: parsed.note },
        },
      });

      // Notify interviewers if requested
      if (parsed.notifyInterviewers) {
        await prisma.notification.createMany({
          data: updated.interviewers.map(i => ({
            companyId: auth.companyId,
            userId: i.userId,
            type: 'INTERVIEW_RESCHEDULED',
            title: 'Interview Rescheduled',
            message: `Interview "${updated.title}" has been rescheduled to ${new Date(updated.scheduledAt).toLocaleString()}`,
            data: { entityType: 'Interview', entityId: id, actionUrl: `/interviews/${id}` },
          })),
        });
      }

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'INTERVIEW_RESCHEDULED',
          entityType: 'Interview',
          entityId: id,
          oldValues: { scheduledAt: existing.scheduledAt, status: existing.status },
          newValues: { scheduledAt: parsed.scheduledAt, status: 'RESCHEDULED' },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json(updated);
    }

    if (action === 'add_feedback') {
      const parsed = addFeedbackSchema.parse(body);

      // Verify interviewer is part of this interview
      const interviewer = existing.interviewers.find(i => i.userId === parsed.interviewerId);
      if (!interviewer) {
        return NextResponse.json({ error: 'Interviewer not part of this interview' }, { status: 404 });
      }

      // Check if feedback already exists
      const existingFeedback = await prisma.interviewFeedback.findFirst({
        where: { interviewId: id, interviewerId: parsed.interviewerId },
      });

      if (existingFeedback) {
        return NextResponse.json({ error: 'Feedback already submitted by this interviewer' }, { status: 409 });
      }

      const feedback = await prisma.interviewFeedback.create({
        data: {
          interviewId: id,
          ...parsed,
        },
        include: { interviewer: { select: { id: true, firstName: true, lastName: true, email: true } } },
      });

      // Update interviewer status to confirmed
      await prisma.interviewInterviewer.update({
        where: { interviewId_userId: { interviewId: id, userId: parsed.interviewerId } },
        data: { status: 'ACCEPTED' },
      });

      // Create activity
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: id,
          action: 'INTERVIEW_FEEDBACK_ADDED',
          description: `Feedback added by ${interviewer.user.firstName} ${interviewer.user.lastName}: ${feedback.overallRating}`,
          metadata: { overallRating: feedback.overallRating },
        },
      });

      // Notify submission owner
      await prisma.notification.create({
        data: {
          companyId: auth.companyId,
          userId: existing.submission.submittedById || existing.createdById,
          type: 'FEEDBACK_REQUEST',
          title: 'New Interview Feedback',
          message: `${interviewer.user.firstName} ${interviewer.user.lastName} submitted feedback for ${existing.submission.candidate.firstName} ${existing.submission.candidate.lastName}`,
          data: { entityType: 'Interview', entityId: id, actionUrl: `/interviews/${id}` },
        },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          action: 'INTERVIEW_FEEDBACK_ADDED',
          entityType: 'InterviewFeedback',
          entityId: feedback.id,
          newValues: { interviewId: id, interviewerId: parsed.interviewerId, overallRating: parsed.overallRating },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return NextResponse.json(feedback, { status: 201 });
    }

    if (action === 'update_interviewer') {
      const parsed = updateInterviewerSchema.parse(body);

      const interviewer = existing.interviewers.find(i => i.userId === parsed.interviewerId);
      if (!interviewer) {
        return NextResponse.json({ error: 'Interviewer not part of this interview' }, { status: 404 });
      }

      const updated = await prisma.interviewInterviewer.update({
        where: { interviewId_userId: { interviewId: id, userId: parsed.interviewerId } },
        data: { status: parsed.status },
      });

      // Activity
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: id,
          action: 'INTERVIEWER_STATUS_CHANGED',
          description: `${interviewer.user.firstName} ${interviewer.user.lastName} status changed to ${parsed.status}`,
          metadata: { interviewerId: parsed.interviewerId, fromStatus: interviewer.status, toStatus: parsed.status },
        },
      });

      return NextResponse.json(updated);
    }

    // Regular update
    const data = updateInterviewSchema.parse(body);

    // Verify interviewers if provided
    if (data.interviewers) {
      const interviewers = await prisma.user.findMany({
        where: { id: { in: data.interviewers }, companyId: auth.companyId },
        select: { id: true },
      });
      if (interviewers.length !== data.interviewers.length) {
        return NextResponse.json({ error: 'Some interviewers not found' }, { status: 404 });
      }
    }

    // Check for conflicts if time changed
    if (data.scheduledAt && data.scheduledAt !== existing.scheduledAt.toISOString()) {
      const interviewerIds = data.interviewers || existing.interviewers.map(i => i.userId);
      const conflicts = await prisma.interview.findMany({
        where: {
          id: { not: id },
          interviewers: { some: { userId: { in: interviewerIds } } },
          status: { in: ['SCHEDULED', 'CONFIRMED'] },
          OR: [
            {
              scheduledAt: { lt: new Date(new Date(data.scheduledAt).getTime() + (data.durationMinutes || existing.durationMinutes) * 60000) },
              AND: { scheduledAt: { gte: new Date(data.scheduledAt) } },
            },
            {
              scheduledAt: { lte: new Date(data.scheduledAt) },
              AND: {
                scheduledAt: { gt: new Date(new Date(data.scheduledAt).getTime() - (data.durationMinutes || existing.durationMinutes) * 60000) },
              },
            },
          ],
        },
        include: { interviewers: { select: { userId: true } } },
      });

      const conflictingInterviewers = new Set<string>();
      for (const conflict of conflicts) {
        for (const i of conflict.interviewers) {
          if (interviewerIds.includes(i.userId)) {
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
    }

    // Prepare update data
    const updateData: any = { ...data, updatedAt: new Date() };
    if (data.scheduledAt) updateData.scheduledAt = new Date(data.scheduledAt);

    // Handle interviewer updates
    if (data.interviewers) {
      const currentInterviewerIds = new Set(existing.interviewers.map(i => i.userId));
      const newInterviewerIds = new Set(data.interviewers);

      // Remove interviewers no longer in the list
      const toRemove = Array.from(currentInterviewerIds).filter(id => !newInterviewerIds.has(id));
      if (toRemove.length > 0) {
        await prisma.interviewInterviewer.deleteMany({
          where: { interviewId: id, userId: { in: toRemove } },
        });
      }

      // Add new interviewers
      const toAdd = Array.from(newInterviewerIds).filter(id => !currentInterviewerIds.has(id));
      if (toAdd.length > 0) {
        await prisma.interviewInterviewer.createMany({
          data: toAdd.map(userId => ({
            interviewId: id,
            userId,
            status: 'PENDING',
          })),
        });

        // Notify new interviewers
        await prisma.notification.createMany({
          data: toAdd.map(userId => ({
            companyId: auth.companyId,
            userId,
            type: 'INTERVIEW_SCHEDULED',
            title: 'Added to Interview',
            message: `You have been added as an interviewer for "${existing.title}"`,
            data: { entityType: 'Interview', entityId: id, actionUrl: `/interviews/${id}` },
          })),
        });
      }
    }

    const updated = await prisma.interview.update({
      where: { id },
      data: updateData,
      include: {
        submission: {
          select: { candidate: { select: { firstName: true, lastName: true } }, jobDescription: { select: { title: true } } },
        },
        interviewers: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } },
      },
    });

    // Create activity for status change
    if (data.status && data.status !== existing.status) {
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: id,
          action: 'INTERVIEW_STATUS_CHANGED',
          description: `Status changed from ${existing.status} to ${data.status}`,
          metadata: { fromStatus: existing.status, toStatus: data.status },
        },
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'INTERVIEW_UPDATED',
        entityType: 'Interview',
        entityId: id,
        oldValues: {
          type: existing.type,
          title: existing.title,
          scheduledAt: existing.scheduledAt,
          durationMinutes: existing.durationMinutes,
          status: existing.status,
          location: existing.location,
          meetingLink: existing.meetingLink,
        },
        newValues: data,
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[API:interviews:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/interviews/[id] - Delete/cancel interview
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

    const permissionCheck = requirePermission(auth, 'interviews:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const hardDelete = searchParams.get('hard') === 'true';

    const existing = await prisma.interview.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        submission: { include: { candidate: true } },
        interviewers: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }

    if (hardDelete) {
      // Hard delete - remove all related data
      await prisma.interviewFeedback.deleteMany({ where: { interviewId: id } });
      await prisma.interviewInterviewer.deleteMany({ where: { interviewId: id } });
      await prisma.interviewReminder.deleteMany({ where: { interviewId: id } });
      await prisma.activityLog.deleteMany({ where: { entityId: id, entityType: 'Interview' } });
      await prisma.notification.deleteMany({ where: { data: { path: ['entityId'], equals: id } } });
      await prisma.interview.delete({ where: { id } });
    } else {
      // Soft delete - mark as cancelled
      await prisma.interview.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          updatedAt: new Date(),
        },
      });

      // Create activity
      await prisma.activityLog.create({
        data: {
          companyId: auth.companyId,
          userId: auth.userId,
          entityType: 'Interview',
          entityId: id,
          action: 'INTERVIEW_CANCELLED',
          description: `Interview cancelled`,
          metadata: { previousStatus: existing.status },
        },
      });

      // Notify interviewers
      await prisma.notification.createMany({
        data: existing.interviewers.map(i => ({
          companyId: auth.companyId,
          userId: i.userId,
          type: 'INTERVIEW_CANCELLED',
          title: 'Interview Cancelled',
          message: `Interview "${existing.title}" for ${existing.submission.candidate.firstName} ${existing.submission.candidate.lastName} has been cancelled`,
          data: { entityType: 'Interview', entityId: id, actionUrl: `/interviews/${id}` },
        })),
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'INTERVIEW_CANCELLED',
        entityType: 'Interview',
        entityId: id,
        oldValues: { status: existing.status, title: existing.title },
        newValues: hardDelete ? Prisma.JsonNull : { status: 'CANCELLED' },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: hardDelete ? 'Interview permanently deleted' : 'Interview cancelled'
    });
  } catch (error) {
    console.error('[API:interviews:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}