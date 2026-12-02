// AI Matching Worker - Semantic vector search + weighted skill matching
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, AIMatchingJobData, MatchingWeights, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';
import { OpenAI } from 'openai';

// ============================================
// OPENAI CLIENT
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const MATCHING_MODEL = 'gpt-4o-mini';

// ============================================
// DEFAULT MATCHING WEIGHTS
// ============================================

const DEFAULT_WEIGHTS: MatchingWeights = {
  requiredSkills: 35,
  experience: 20,
  responsibilities: 15,
  technicalStack: 15,
  education: 10,
  certifications: 5,
};

// ============================================
// VECTOR SIMILARITY SEARCH
// ============================================

async function findSimilarCandidates(
  companyId: string,
  jdEmbedding: number[],
  topK: number = 50
): Promise<{ id: string; similarity: number }[]> {
  const vectorLiteral = `[${jdEmbedding.join(',')}]`;

  const results = await prisma.$queryRaw<{ id: string; similarity: number }[]>`
    SELECT r."candidateId" as id, 1 - (r."embedding" <=> ${vectorLiteral}::vector) as similarity
    FROM "Resume" r
    INNER JOIN "Candidate" c ON r."candidateId" = c."id"
    WHERE r."companyId" = ${companyId}
      AND r."embedding" IS NOT NULL
      AND c."status" = 'ACTIVE'
    ORDER BY r."embedding" <=> ${vectorLiteral}::vector
    LIMIT ${topK}
  `;

  return results.map(r => ({ id: r.id, similarity: Number(r.similarity) }));
}

// ============================================
// SKILL MATCHING LOGIC
// ============================================

function calculateSkillMatch(
  candidateSkills: string[],
  requiredSkills: string[],
  preferredSkills: string[]
): {
  score: number;
  matchedRequired: string[];
  missingRequired: string[];
  matchedPreferred: string[];
  missingPreferred: string[];
  partialMatches: string[];
} {
  const candSkillsLower = candidateSkills.map(s => s.toLowerCase());

  const matchedRequired = requiredSkills.filter(req =>
    candSkillsLower.some(cs => cs.includes(req.toLowerCase()) || req.toLowerCase().includes(cs))
  );

  const missingRequired = requiredSkills.filter(req =>
    !candSkillsLower.some(cs => cs.includes(req.toLowerCase()) || req.toLowerCase().includes(cs))
  );

  const matchedPreferred = preferredSkills.filter(pref =>
    candSkillsLower.some(cs => cs.includes(pref.toLowerCase()) || pref.toLowerCase().includes(cs))
  );

  const missingPreferred = preferredSkills.filter(pref =>
    !candSkillsLower.some(cs => cs.includes(pref.toLowerCase()) || pref.toLowerCase().includes(cs))
  );

  // Partial matches - candidate has related skills not in JD
  const allJDSkills = [...requiredSkills, ...preferredSkills].map(s => s.toLowerCase());
  const partialMatches = candidateSkills.filter(cs =>
    !allJDSkills.some(js => js.includes(cs.toLowerCase()) || cs.toLowerCase().includes(js))
  ).slice(0, 5);

  // Score: required skills weighted heavily
  const requiredScore = requiredSkills.length > 0
    ? (matchedRequired.length / requiredSkills.length) * 100
    : 50;
  const preferredScore = preferredSkills.length > 0
    ? (matchedPreferred.length / preferredSkills.length) * 100
    : 50;

  const score = Math.round(requiredScore * 0.7 + preferredScore * 0.3);

  return {
    score,
    matchedRequired,
    missingRequired,
    matchedPreferred,
    missingPreferred,
    partialMatches,
  };
}

function calculateExperienceMatch(candidateExp: number, requiredExp: string): number {
  // Parse required experience (e.g., "8+ years", "5-10 years")
  const match = requiredExp.match(/(\d+)/);
  const requiredYears = match ? parseInt(match[1]) : 5;

  if (candidateExp >= requiredYears) return 100;
  if (candidateExp >= requiredYears * 0.75) return 85;
  if (candidateExp >= requiredYears * 0.5) return 65;
  return Math.max(30, Math.round((candidateExp / requiredYears) * 100));
}

// ============================================
// AI ENHANCED MATCHING (LLM-based reasoning)
// ============================================

async function getAIEnhancedScore(
  candidate: any,
  jd: any,
  skillMatch: any
): Promise<{ score: number; reasoning: string; concerns: string[] }> {
  const prompt = `You are an expert technical recruiter evaluating a candidate for a specific role.

JOB DESCRIPTION:
Title: ${jd.title}
Summary: ${jd.aiSummary || 'N/A'}
Required Skills: ${jd.requiredSkills.join(', ')}
Preferred Skills: ${jd.preferredSkills.join(', ')}
Responsibilities: ${jd.responsibilities.join('; ')}
Experience Required: ${jd.yearsExperience}
Tech Stack: ${jd.technologies.join(', ')}

CANDIDATE:
Name: ${candidate.firstName} ${candidate.lastName}
Title: ${candidate.jobTitle}
Experience: ${candidate.totalExperience || 0} years
Primary Skill: ${candidate.primarySkill}
Skills: ${candidate.secondarySkills.join(', ')}
Current Company: ${candidate.currentCompany}

SKILL MATCH ANALYSIS:
Matched Required: ${skillMatch.matchedRequired.join(', ') || 'None'}
Missing Required: ${skillMatch.missingRequired.join(', ') || 'None'}
Matched Preferred: ${skillMatch.matchedPreferred.join(', ') || 'None'}

Provide a JSON response with:
{
  "score": number (0-100),
  "reasoning": "2-3 sentences explaining the match quality",
  "concerns": ["concern1", "concern2"] or [],
  "strengths": ["strength1", "strength2"] or []
}`;

  try {
    const response = await openai.chat.completions.create({
      model: MATCHING_MODEL,
      messages: [
        { role: 'system', content: 'You are a precise technical recruiter. Return only valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2,
      response_format: { type: 'json_object' },
      max_tokens: 800,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    // Log AI usage
    if (response.usage) {
      await prisma.aIUsageLog.create({
        data: {
          companyId: candidate.companyId,
          userId: candidate.id, // using candidate id as placeholder
          operation: 'AI_MATCHING',
          model: MATCHING_MODEL,
          inputTokens: response.usage.prompt_tokens,
          outputTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
          estimatedCost: (response.usage.prompt_tokens / 1_000_000) * 0.15 + (response.usage.completion_tokens / 1_000_000) * 0.60,
          duration: 0,
          status: 'success',
          metadata: { candidateId: candidate.id, jobDescriptionId: jd.id },
        },
      });
    }

    return {
      score: Math.max(0, Math.min(100, result.score || 50)),
      reasoning: result.reasoning || 'AI analysis completed',
      concerns: result.concerns || [],
    };
  } catch (error) {
    console.error('[AIMatching] AI enhancement failed:', error);
    return {
      score: 50,
      reasoning: 'AI analysis unavailable, using algorithmic scoring only',
      concerns: ['AI evaluation failed'],
    };
  }
}

// ============================================
// WORKER PROCESSOR
// ============================================

async function processAIMatching(job: Job<AIMatchingJobData>) {
  const { jobDescriptionId, companyId, candidateIds, topK = 20, weights } = job.data;

  console.log(`[AIMatching] Running matching for JD ${jobDescriptionId}`);

  await job.updateProgress(10);

  // 1. Get Job Description embedding via raw query (embedding is Unsupported in Prisma schema select)
  // Use raw query to fetch embedding, then get other fields from regular query
  const jdRaw = await prisma.$queryRaw<{ id: string; embedding: string }[]>`
    SELECT id, embedding::text as embedding FROM "JobDescription" WHERE id = ${jobDescriptionId}
  `;
  if (!jdRaw || !jdRaw[0]?.embedding) throw new Error('Job Description not found or no embedding');

  const jdEmbedding: number[] = JSON.parse(jdRaw[0].embedding);

  // Get full JD details for matching calculation
  const fullJd = await prisma.jobDescription.findUnique({
    where: { id: jobDescriptionId },
    select: {
      id: true,
      title: true,
      aiSummary: true,
      requiredSkills: true,
      preferredSkills: true,
      responsibilities: true,
      yearsExperience: true,
      technologies: true,
      companyId: true,
    },
  });

  await job.updateProgress(20);

  // 2. Find similar candidates via vector search (on Resume.embedding)
  const similarCandidates = await findSimilarCandidates(companyId, jdEmbedding, topK * 2);
  await job.updateProgress(40);

  // 3. Get candidate details for top vector matches
  const candidateIdsToCheck = candidateIds && candidateIds.length > 0
    ? candidateIds
    : similarCandidates.slice(0, topK).map(c => c.id);

  const candidates = await prisma.candidate.findMany({
    where: {
      id: { in: candidateIdsToCheck },
      companyId,
      status: 'ACTIVE',
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      jobTitle: true,
      totalExperience: true,
      primarySkill: true,
      secondarySkills: true,
      currentCompany: true,
      companyId: true,
    },
  });

  await job.updateProgress(50);

  // 4. Calculate weighted match scores for each candidate
  const matchingWeights = weights || DEFAULT_WEIGHTS;
  const matchResults = [];

  for (const candidate of candidates) {
    const allSkills = [candidate.primarySkill, ...candidate.secondarySkills].filter(Boolean) as string[];

    // Skill matching
    const skillMatch = calculateSkillMatch(
      allSkills,
      fullJd?.requiredSkills || [],
      fullJd?.preferredSkills || []
    );

    // Experience matching
    const expMatch = calculateExperienceMatch(
      candidate.totalExperience || 0,
      fullJd?.yearsExperience || '5 years'
    );

    // Vector similarity (semantic match) - match resume embedding
    const similarResume = similarCandidates.find(c => c.id === candidate.id);
    const vectorMatch = similarResume?.similarity || 0;
    const semanticScore = Math.round(vectorMatch * 100);

    // AI Enhanced scoring (for top candidates only to save costs)
    let aiScore = 0;
    let aiReasoning = '';
    let aiConcerns: string[] = [];

    if (matchResults.length < 5) { // Only top 5 get AI analysis
      const aiResult = await getAIEnhancedScore(candidate, fullJd, skillMatch);
      aiScore = aiResult.score;
      aiReasoning = aiResult.reasoning;
      aiConcerns = aiResult.concerns;
    }

    // Weighted final score
    const finalScore = Math.round(
      (skillMatch.score * matchingWeights.requiredSkills / 100) * 0.4 +
      (expMatch * matchingWeights.experience / 100) * 0.2 +
      (semanticScore * matchingWeights.technicalStack / 100) * 0.2 +
      (aiScore * 0.2) // AI contributes 20% of final score
    );

    const clampedScore = Math.min(99, Math.max(1, finalScore));

    matchResults.push({
      candidateId: candidate.id,
      candidateName: `${candidate.firstName} ${candidate.lastName}`,
      candidateTitle: candidate.jobTitle,
      finalScore: clampedScore,
      skillMatch: skillMatch.score,
      experienceMatch: expMatch,
      semanticScore,
      aiScore,
      aiReasoning,
      aiConcerns,
      matchedRequired: skillMatch.matchedRequired,
      missingRequired: skillMatch.missingRequired,
      matchedPreferred: skillMatch.matchedPreferred,
      missingPreferred: skillMatch.missingPreferred,
      partialMatches: skillMatch.partialMatches,
    });
  }

  // Sort by final score descending
  matchResults.sort((a, b) => b.finalScore - a.finalScore);

  await job.updateProgress(70);

  // 5. Store match results in database - ONE JDMatch PER CANDIDATE
  const createdMatches = [];

  for (const result of matchResults) {
    const jdMatch = await prisma.jDMatch.create({
      data: {
        jobDescriptionId,
        candidateId: result.candidateId,
        companyId,
        matchScore: result.finalScore,
        matchStatus: 'COMPLETED',
        // Detailed scores
        requiredSkillsScore: result.skillMatch,
        experienceScore: result.experienceMatch,
        responsibilitiesScore: result.semanticScore, // using semantic as proxy
        technicalStackScore: result.semanticScore,
        industryScore: 50,
        locationAuthScore: 50,
        preferredSkillsScore: result.skillMatch,
        // Skill breakdown
        strongMatches: result.matchedRequired,
        partialMatches: result.partialMatches,
        missingSkills: result.missingRequired,
        unknownSkills: result.missingPreferred,
        // Analysis
        aiExplanation: result.aiReasoning,
        aiRecommendation: result.aiConcerns.length > 0 ? 'Review concerns' : 'Good match',
        concerns: result.aiConcerns,
        matchedAt: new Date(),
        matchedBy: 'AI',
        version: 1,
      },
    });

    // Store detailed match results
    await prisma.jDMatchDetail.createMany({
      data: [
        ...result.matchedRequired.map(skill => ({
          jdMatchId: jdMatch.id,
          candidateId: result.candidateId,
          jdRequirement: skill,
          jdCategory: 'required_skill',
          matchType: 'STRONG_MATCH',
          confidence: 0.9,
        })),
        ...result.partialMatches.map(skill => ({
          jdMatchId: jdMatch.id,
          candidateId: result.candidateId,
          jdRequirement: skill,
          jdCategory: 'related_skill',
          matchType: 'PARTIAL_MATCH',
          confidence: 0.6,
        })),
        ...result.missingRequired.map(skill => ({
          jdMatchId: jdMatch.id,
          candidateId: result.candidateId,
          jdRequirement: skill,
          jdCategory: 'required_skill',
          matchType: 'MISSING',
          confidence: 0.9,
        })),
        ...result.missingPreferred.map(skill => ({
          jdMatchId: jdMatch.id,
          candidateId: result.candidateId,
          jdRequirement: skill,
          jdCategory: 'preferred_skill',
          matchType: 'MISSING',
          confidence: 0.7,
        })),
      ],
    });

    createdMatches.push(jdMatch);
  }

  await job.updateProgress(90);

  // 6. Audit log
  await createAuditLog({
    companyId,
    action: 'MATCH_GENERATED',
    entityType: 'JDMatch',
    entityId: createdMatches[0]?.id || '',
    newValues: {
      jobDescriptionId,
      candidatesAnalyzed: matchResults.length,
      topScore: matchResults[0]?.finalScore,
      topCandidate: matchResults[0]?.candidateName,
    },
  });

  await job.updateProgress(100);

  return {
    success: true,
    jdMatchIds: createdMatches.map(m => m.id),
    candidatesAnalyzed: matchResults.length,
    topMatches: matchResults.slice(0, 5).map(r => ({
      candidateId: r.candidateId,
      name: r.candidateName,
      score: r.finalScore,
    })),
  };
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const aiMatchingWorker = new Worker<AIMatchingJobData>(
  QUEUE_NAMES.AI_MATCHING,
  processAIMatching,
  {
    connection: redis,
    concurrency: 1, // Sequential to manage AI API costs
    limiter: {
      max: 10,
      duration: 60000,
    },
  }
);

aiMatchingWorker.on('completed', (job) => {
  console.log(`[AIMatching] Job ${job.id} completed - ${job.returnvalue?.jdMatchIds?.length || 0} matches created`);
});

aiMatchingWorker.on('failed', (job, err) => {
  console.error(`[AIMatching] Job ${job?.id} failed:`, err);
});

aiMatchingWorker.on('error', (err) => {
  console.error('[AIMatching] Worker error:', err);
});

console.log('[AIMatching] Worker started');