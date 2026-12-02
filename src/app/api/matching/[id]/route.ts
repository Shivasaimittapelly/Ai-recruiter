// Individual Match API - Get detailed match with comparison view
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateMatchSchema = z.object({
  matchStatus: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  recruiterOverride: z.number().min(0).max(100).optional(),
  overrideReason: z.string().max(2000).optional(),
});

// ============================================
// GET /api/matching/[id] - Get match with full details and comparison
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
    const comparisonIds = searchParams.get('comparisonIds')?.split(',').filter(Boolean) || [];
    const includeDetails = searchParams.get('details') !== 'false';

    // Get the match
    const match = await prisma.jDMatch.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        jobDescription: {
          select: {
            id: true,
            title: true,
            aiSummary: true,
            requiredSkills: true,
            preferredSkills: true,
            responsibilities: true,
            yearsExperience: true,
            education: true,
            certifications: true,
            technologies: true,
            niceToHave: true,
            employmentType: true,
            location: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true, linkedIn: true, currentLocation: true, totalExperience: true, primarySkill: true, currentCompany: true },
        },
        details: includeDetails
          ? {
              orderBy: { jdRequirement: 'asc' },
              take: 50,
            }
          : false,
      },
    });

    if (!match) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }

    // Build comparison view if candidate IDs provided
    let comparison = null;
    if (comparisonIds.length > 0) {
      const candidates = await prisma.candidate.findMany({
        where: { id: { in: comparisonIds }, companyId: auth.companyId },
        include: {
          resumes: {
            where: { isPrimary: true },
            take: 1,
            select: { id: true, fileName: true, extractedData: true },
          },
          skills: true,
          submissions: {
            where: { jobDescriptionId: match.jobDescriptionId },
            take: 1,
            select: { id: true, status: true, matchScore: true },
          },
        },
      });

      // Build comparison data aligned with JD requirements
      const jd = match.jobDescription;
      comparison = candidates.map(candidate => {
        const resume = candidate.resumes[0];
        const parsed = resume?.extractedData as any;
        const candidateSkills = parsed?.skills || candidate.skills.map(s => s.skill) || [];

        // Calculate skill overlaps
        const requiredSkillsSet = new Set(jd.requiredSkills.map(s => s.toLowerCase()));
        const candidateSkillsSet = new Set(candidateSkills.map((s: string) => s.toLowerCase()));
        const preferredSkillsSet = new Set(jd.preferredSkills.map(s => s.toLowerCase()));

        const strongMatches = jd.requiredSkills.filter(s => candidateSkillsSet.has(s.toLowerCase()));
        const partialMatches = jd.preferredSkills.filter(s => candidateSkillsSet.has(s.toLowerCase()));
        const missingRequired = jd.requiredSkills.filter(s => !candidateSkillsSet.has(s.toLowerCase()));

        return {
          candidate,
          comparison: {
            strongMatches,
            partialMatches,
            missingRequired,
            experienceMatch: (candidate.totalExperience ?? 0) >= parseFloat(jd.yearsExperience?.replace(/\D/g, '') || '0'),
            educationMatch: jd.education ? candidate.education?.some(e => JSON.stringify(e).toLowerCase().includes(jd.education!.toLowerCase().split(' ')[0])) : null,
            certificationsMatch: jd.certifications.filter(c => candidate.certifications?.some(cc => JSON.stringify(cc).toLowerCase().includes(c.toLowerCase()))),
          },
          submission: candidate.submissions[0] || null,
        };
      });
    }

    return NextResponse.json({ match, comparison });
  } catch (error) {
    console.error('[API:matching:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/matching/[id] - Update match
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

    const permissionCheck = requirePermission(auth, 'matching:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateMatchSchema.parse(body);

    // Check if match exists
    const existing = await prisma.jDMatch.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }

    const match = await prisma.jDMatch.update({
      where: { id },
      data,
      include: {
        jobDescription: { select: { id: true, title: true } },
        candidate: { select: { id: true, firstName: true, lastName: true, jobTitle: true } },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'JD_UPDATED',
        entityType: 'JDMatch',
        entityId: id,
        oldValues: {
          matchStatus: existing.matchStatus,
          recruiterOverride: existing.recruiterOverride,
        },
        newValues: data,
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(match);
  } catch (error) {
    console.error('[API:matching:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/matching/[id] - Delete match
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

    const permissionCheck = requirePermission(auth, 'matching:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const existing = await prisma.jDMatch.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }

    // Delete match details first (cascade)
    await prisma.jDMatchDetail.deleteMany({ where: { jdMatchId: id } });
    await prisma.jDMatch.delete({ where: { id } });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'JD_UPDATED',
        entityType: 'JDMatch',
        entityId: id,
        oldValues: { jobDescriptionId: existing.jobDescriptionId, matchStatus: existing.matchStatus, deleted: true },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, message: 'Match deleted' });
  } catch (error) {
    console.error('[API:matching:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
