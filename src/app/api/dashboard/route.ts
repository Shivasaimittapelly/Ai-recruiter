// Dashboard overview API - real counts + recent activity for the dashboard home page
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';

// ============================================
// GET /api/dashboard - Real overview stats + recent activity
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // VIEW_CANDIDATES ('candidates:read') is held by every role; there is no dedicated dashboard permission
    const permissionCheck = requirePermission(auth, 'candidates:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const companyId = auth.companyId;

    // Run all counts in parallel
    const [
      totalCandidates,
      activeCandidates,
      placedCandidates,
      totalJobDescriptions,
      openJobDescriptions,
      totalClients,
      totalMatches,
      highMatches,
      completedMatches,
      totalSubmissions,
      totalTalentPools,
    ] = await Promise.all([
      prisma.candidate.count({ where: { companyId } }),
      prisma.candidate.count({ where: { companyId, status: 'ACTIVE' } }),
      prisma.candidate.count({ where: { companyId, status: 'PLACED' } }),
      prisma.jobDescription.count({ where: { companyId } }),
      prisma.jobDescription.count({ where: { companyId, status: 'ACTIVE' } }),
      prisma.client.count({ where: { companyId } }),
      prisma.jDMatch.count({ where: { companyId } }),
      prisma.jDMatch.count({ where: { companyId, matchScore: { gte: 90 } } }),
      prisma.jDMatch.count({ where: { companyId, matchStatus: 'COMPLETED' } }),
      prisma.submission.count({ where: { companyId } }),
      prisma.talentPool.count({ where: { companyId } }),
    ]);

    // Recent activity: latest candidates, JDs, matches, clients (small parallel queries)
    const [recentCandidates, recentJobDescriptions, recentMatches, recentClients] = await Promise.all([
      prisma.candidate.findMany({
        where: { companyId },
        orderBy: { dateAdded: 'desc' },
        take: 4,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          jobTitle: true,
          status: true,
          dateAdded: true,
        },
      }),
      prisma.jobDescription.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
          client: { select: { name: true } },
        },
      }),
      prisma.jDMatch.findMany({
        where: { companyId, matchStatus: 'COMPLETED' },
        orderBy: { matchedAt: 'desc' },
        take: 4,
        select: {
          id: true,
          matchScore: true,
          matchedAt: true,
          jobDescription: { select: { title: true } },
          candidate: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.client.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 2,
        select: {
          id: true,
          name: true,
          createdAt: true,
          _count: { select: { jobDescriptions: true } },
        },
      }),
    ]);

    // Merge into a single activity feed, newest first, top 8
    type ActivityItem = {
      id: string;
      type: 'candidate' | 'job' | 'match' | 'client';
      title: string;
      description: string;
      time: string;
      status?: string;
    };

    const activities: ActivityItem[] = [];

    for (const c of recentCandidates) {
      activities.push({
        id: `candidate-${c.id}`,
        type: 'candidate',
        title: 'New candidate added',
        description: `${c.firstName} ${c.lastName}${c.jobTitle ? ` — ${c.jobTitle}` : ''}`,
        time: c.dateAdded.toISOString(),
        status: c.status,
      });
    }

    for (const jd of recentJobDescriptions) {
      activities.push({
        id: `jd-${jd.id}`,
        type: 'job',
        title: 'Job description added',
        description: `${jd.title}${jd.client?.name ? ` for ${jd.client.name}` : ''}`,
        time: jd.createdAt.toISOString(),
        status: jd.status,
      });
    }

    for (const m of recentMatches) {
      activities.push({
        id: `match-${m.id}`,
        type: 'match',
        title: `AI match found (${Math.round(m.matchScore)}%)`,
        description: `${m.candidate.firstName} ${m.candidate.lastName} matched for ${m.jobDescription.title}`,
        time: m.matchedAt.toISOString(),
        status: 'COMPLETED',
      });
    }

    for (const cl of recentClients) {
      activities.push({
        id: `client-${cl.id}`,
        type: 'client',
        title: 'Client onboarded',
        description: `${cl.name} with ${cl._count.jobDescriptions} job description${cl._count.jobDescriptions === 1 ? '' : 's'}`,
        time: cl.createdAt.toISOString(),
        status: 'ACTIVE',
      });
    }

    activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    return NextResponse.json({
      stats: {
        totalCandidates,
        activeCandidates,
        placedCandidates,
        totalJobDescriptions,
        openJobDescriptions,
        totalClients,
        totalMatches,
        highMatches,
        completedMatches,
        totalSubmissions,
        totalTalentPools,
      },
      activities: activities.slice(0, 8),
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return NextResponse.json({ error: 'Failed to load dashboard data' }, { status: 500 });
  }
}
