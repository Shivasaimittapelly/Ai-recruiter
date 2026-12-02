// Instant synchronous matching — works without Redis/workers.
// POST /api/matching/instant { jdText } -> top matched candidates with scores.
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';

// Common tech skills to detect in JD text and candidate profiles
const SKILL_LEXICON = [
  'javascript', 'typescript', 'react', 'next.js', 'node.js', 'node', 'express', 'python',
  'java', 'spring', 'dotnet', '.net', 'c#', 'c++', 'go', 'rust', 'php', 'ruby', 'rails',
  'sql', 'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'dynamodb',
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'ci/cd', 'jenkins',
  'graphql', 'rest api', 'microservices', 'html', 'css', 'tailwind', 'angular', 'vue',
  'flutter', 'react native', 'swift', 'kotlin', 'android', 'ios', 'machine learning',
  'data science', 'pandas', 'numpy', 'tensorflow', 'pytorch', 'nlp', 'devops', 'sre',
  'agile', 'scrum', 'git', 'linux', 'bash', 'salesforce', 'sap', 'tableau', 'power bi',
  'figma', 'ui/ux', 'qa', 'selenium', 'cypress', 'kafka', 'rabbitmq', 'spark', 'hadoop',
];

const STOP_WORDS = new Set(['and', 'or', 'the', 'with', 'for', 'a', 'an', 'in', 'to', 'of', 'on', 'is', 'are', 'our', 'we', 'you', 'will', 'be', 'as', 'at', 'by', 'from', 'that', 'this', 'have', 'has', 'strong', 'good', 'excellent', 'years', 'year', 'experience']);

function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found = SKILL_LEXICON.filter(skill => lower.includes(skill));
  // Also pick capitalized/quoted tokens that look like skills (heuristic)
  return [...new Set(found)];
}

function extractYears(text: string): number | null {
  const m = text.match(/(\d+)\+?\s*(?:-\s*(\d+))?\s*(?:\+)?\s*years?\s+(?:of\s+)?experience/i);
  if (m) return parseInt(m[2] || m[1], 10);
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'matching:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const jdText: string = typeof body.jdText === 'string' ? body.jdText : '';
    if (jdText.trim().length < 10) {
      return NextResponse.json({ error: 'Job description text is too short (min 10 chars)' }, { status: 400 });
    }

    const jdSkills = extractSkills(jdText);
    const jdYears = extractYears(jdText);
    const jdLower = jdText.toLowerCase();

    // Pull active candidates for this company
    const candidates = await prisma.candidate.findMany({
      where: { companyId: auth.companyId, status: { in: ['ACTIVE', 'ON_HOLD'] } },
      select: {
        id: true, firstName: true, lastName: true, email: true, jobTitle: true,
        currentCompany: true, totalExperience: true, primarySkill: true,
        secondarySkills: true, currentLocation: true, notes: true,
      },
      take: 500,
    });

    const scored = candidates.map((c) => {
      const profileText = [
        c.primarySkill, ...(c.secondarySkills || []), c.jobTitle, c.notes, c.currentCompany,
      ].filter(Boolean).join(' ').toLowerCase();

      const candidateSkills = extractSkills(profileText + ' ' + (c.primarySkill || '').toLowerCase());

      // Skill overlap
      const matchedSkills = jdSkills.filter(s => candidateSkills.includes(s));
      const skillScore = jdSkills.length === 0
        ? 50
        : Math.round((matchedSkills.length / jdSkills.length) * 100);

      // Experience match
      let expScore = 70;
      if (jdYears !== null) {
        const exp = c.totalExperience ?? 0;
        if (exp >= jdYears) expScore = 100;
        else if (exp >= jdYears * 0.7) expScore = 75;
        else if (exp >= jdYears * 0.5) expScore = 50;
        else expScore = 25;
      }

      // Role/title relevance: title words in profile
      const titleWords = jdLower
        .replace(/[^a-z\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 3 && !STOP_WORDS.has(w));
      const titleHits = titleWords.filter(w => profileText.includes(w)).length;
      const titleScore = titleWords.length === 0 ? 50 : Math.min(100, Math.round((titleHits / titleWords.length) * 150));

      const matchScore = Math.round(skillScore * 0.55 + expScore * 0.25 + titleScore * 0.20);

      const missingSkills = jdSkills.filter(s => !candidateSkills.includes(s));

      return {
        candidate: {
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          jobTitle: c.jobTitle,
          currentCompany: c.currentCompany,
          totalExperience: c.totalExperience,
          currentLocation: c.currentLocation,
        },
        matchScore: Math.max(5, Math.min(99, matchScore)),
        breakdown: {
          skills: skillScore,
          experience: expScore,
          roleRelevance: titleScore,
        },
        matchedSkills,
        missingSkills: missingSkills.slice(0, 8),
      };
    });

    scored.sort((a, b) => b.matchScore - a.matchScore);
    const top = scored.slice(0, 10);

    return NextResponse.json({
      success: true,
      engine: 'synchronous-keyword-v1',
      jdSkillsDetected: jdSkills,
      jdYearsRequired: jdYears,
      candidatesEvaluated: candidates.length,
      matches: top,
    });
  } catch (error) {
    console.error('[API:matching:instant:POST] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
