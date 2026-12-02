// Job Description Matching API - Run AI matching for a JD
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueAIMatching } from '@/lib/queue';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const matchRequestSchema = z.object({
  candidateIds: z.array(z.string().uuid()).optional(),
  topK: z.number().int().min(1).max(100).default(20),
  weights: z.object({
    requiredSkills: z.number().int().min(0).max(100).default(35),
    experience: z.number().int().min(0).max(100).default(20),
    responsibilities: z.number().int().min(0).max(100).default(15),
    technicalStack: z.number().int().min(0).max(100).default(15),
    education: z.number().int().min(0).max(100).default(10),
    certifications: z.number().int().min(0).max(100).default(5),
  }).optional(),
  autoTailorTop: z.number().int().min(0).max(10).default(0),
  tailorOptions: z.object({
    length: z.enum(['1 Page', '2 Pages', '3 Pages']).default('2 Pages'),
    style: z.enum(['ATS Optimized', 'Professional', 'Technical Executive']).default('ATS Optimized'),
    emphasis: z.enum(['Technical Skills', 'Leadership', 'Achievements', 'Balanced']).default('Balanced'),
    format: z.enum(['PDF', 'DOCX', 'Both']).default('PDF'),
  }).optional(),
});

// ============================================
// POST /api/job-descriptions/[id]/match - Run AI matching
// ============================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'matching:run');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = matchRequestSchema.parse(body);

    // Verify JD exists and has embedding
    const jobDescription = await prisma.jobDescription.findFirst({
      where: { id, companyId: auth.companyId },
      select: { id: true, title: true, status: true, aiSummary: true, extractedData: true },
    });

    if (!jobDescription) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    if (!jobDescription.extractedData) {
      return NextResponse.json({
        error: 'Job description not ready for matching. Please wait for analysis and embedding generation to complete.'
      }, { status: 400 });
    }

    if (jobDescription.status === 'ARCHIVED' || jobDescription.status === 'CLOSED') {
      return NextResponse.json({
        error: 'Cannot run matching on archived or filled job descriptions'
      }, { status: 400 });
    }

    // Enqueue matching job
    const job = await enqueueAIMatching({
      jobDescriptionId: id,
      companyId: auth.companyId,
      candidateIds: data.candidateIds,
      topK: data.topK,
      weights: data.weights,
    });

    if (!job) {
      return NextResponse.json({ error: 'Failed to enqueue matching job' }, { status: 500 });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'MATCH_GENERATED',
        entityType: 'JobDescription',
        entityId: id,
        newValues: {
          jobDescriptionTitle: jobDescription.title,
          candidateIds: data.candidateIds?.length || 'auto',
          topK: data.topK,
          weights: data.weights,
          autoTailorTop: data.autoTailorTop,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'AI matching started in background. Results will be available shortly.',
    });
  } catch (error) {
    console.error('[API:job-descriptions:[id]:match:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// GET /api/job-descriptions/[id]/match - Get match results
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

    const permissionCheck = requirePermission(auth, 'matching:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const matchId = searchParams.get('matchId');

    // Verify JD exists
    const jobDescription = await prisma.jobDescription.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!jobDescription) {
      return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
    }

    let jdMatch;

    if (matchId) {
      // Get specific match
      jdMatch = await prisma.jDMatch.findFirst({
        where: { id: matchId, jobDescriptionId: id },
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
              currentCompany: true,
            },
          },
          details: {
            orderBy: { jdRequirement: 'asc' },
            take: 50,
          },
        },
      });
    } else {
      // Get latest match
      jdMatch = await prisma.jDMatch.findFirst({
        where: { jobDescriptionId: id },
        orderBy: { matchedAt: 'desc' },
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
              currentCompany: true,
            },
          },
          details: {
            orderBy: { jdRequirement: 'asc' },
            take: 50,
          },
        },
      });
    }

    if (!jdMatch) {
      return NextResponse.json({
        message: 'No match results found. Run matching first.',
        match: null,
      });
    }

    return NextResponse.json({ match: jdMatch });
  } catch (error) {
    console.error('[API:job-descriptions:[id]:match:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}