// JD Analysis Worker - Parses and structures Job Descriptions using AI
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, JDAnalysisJobData, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';
import { OpenAI } from 'openai';

// ============================================
// OPENAI CLIENT
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const ANALYSIS_MODEL = 'gpt-4o-mini';

// ============================================
// JD ANALYSIS PROMPT
// ============================================

const JD_ANALYSIS_PROMPT = `You are an expert technical recruiter. Analyze the following job description and extract structured information.

Return ONLY valid JSON with this exact schema:
{
  "title": "string - the job title",
  "summary": "string - 2-3 sentence summary of the role",
  "requiredSkills": ["string"] - MUST-HAVE technical skills/technologies",
  "preferredSkills": ["string"] - NICE-TO-HAVE skills",
  "responsibilities": ["string"] - key responsibilities",
  "experience": "string - e.g. '8+ years'",
  "education": "string - e.g. 'Bachelor's in CS or equivalent'",
  "certifications": ["string"] - required certifications",
  "employmentType": "string - Contract/Full-time/Part-time",
  "locationType": "string - Onsite/Hybrid/Remote",
  "location": "string - city, state",
  "salaryMin": number|null - annual USD,
  "salaryMax": number|null - annual USD,
  "techStack": ["string"] - core technology stack",
  "softSkills": ["string"] - required soft skills",
  "domainKnowledge": ["string"] - industry/domain requirements"
}

Job Description:
{TEXT}`;

// ============================================
// WORKER PROCESSOR
// ============================================

async function processJDAnalysis(job: Job<JDAnalysisJobData>) {
  const { jobDescriptionId, companyId, rawText } = job.data;

  console.log(`[JDAnalysis] Analyzing JD ${jobDescriptionId}`);

  await job.updateProgress(10);

  // Call OpenAI for structured extraction
  const prompt = JD_ANALYSIS_PROMPT.replace('{TEXT}', rawText.slice(0, 12000));

  const response = await openai.chat.completions.create({
    model: ANALYSIS_MODEL,
    messages: [
      { role: 'system', content: 'You are a precise technical recruiter. Return only valid JSON.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' },
    max_tokens: 2000,
  });

  await job.updateProgress(50);

  let analysis: any;
  try {
    analysis = JSON.parse(response.choices[0].message.content || '{}');
  } catch (error) {
    console.error('[JDAnalysis] Failed to parse AI response:', error);
    throw new Error('Invalid JSON from AI analysis');
  }

  await job.updateProgress(70);

  // Validate required fields
  if (!analysis.title || !analysis.requiredSkills) {
    throw new Error('AI analysis missing required fields');
  }

  // Update JobDescription with parsed data
  await prisma.jobDescription.update({
    where: { id: jobDescriptionId },
    data: {
      title: analysis.title,
      summary: analysis.summary,
      requiredSkills: analysis.requiredSkills || [],
      preferredSkills: analysis.preferredSkills || [],
      responsibilities: analysis.responsibilities || [],
      experience: analysis.experience,
      education: analysis.education,
      certifications: analysis.certifications || [],
      employmentType: analysis.employmentType,
      locationType: analysis.locationType,
      location: analysis.location,
      salaryMin: analysis.salaryMin,
      salaryMax: analysis.salaryMax,
      techStack: analysis.techStack || [],
      softSkills: analysis.softSkills || [],
      domainKnowledge: analysis.domainKnowledge || [],
      status: 'ACTIVE',
      analyzedAt: new Date(),
    },
  });

  await job.updateProgress(85);

  // Enqueue embedding generation for vector search
  const { enqueueEmbeddingGeneration } = await import('../lib/queue');
  await enqueueEmbeddingGeneration({
    entityType: 'job-description',
    entityId: jobDescriptionId,
    companyId,
    text: `${analysis.title}\n${analysis.summary}\n\nRequired: ${(analysis.requiredSkills || []).join(', ')}\n\nPreferred: ${(analysis.preferredSkills || []).join(', ')}\n\nResponsibilities: ${(analysis.responsibilities || []).join('\n')}\n\nTech Stack: ${(analysis.techStack || []).join(', ')}`,
  });

  // Log AI usage
  const usage = response.usage;
  if (usage) {
    await prisma.aIUsageLog.create({
      data: {
        companyId,
        userId: '', // Would need actual user from context
        operation: 'JD_ANALYSIS',
        model: ANALYSIS_MODEL,
        inputTokens: usage.prompt_tokens,
        outputTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens,
        estimatedCost: (usage.prompt_tokens / 1_000_000) * 0.15 + (usage.completion_tokens / 1_000_000) * 0.60,
        duration: 0,
        status: 'success',
        metadata: { jobDescriptionId },
      },
    });
  }

  // Audit log
  await createAuditLog({
    companyId,
    action: 'JD_UPDATED',
    entityType: 'JobDescription',
    entityId: jobDescriptionId,
    newValues: {
      title: analysis.title,
      requiredSkillsCount: analysis.requiredSkills?.length,
      preferredSkillsCount: analysis.preferredSkills?.length,
    },
  });

  await job.updateProgress(100);

  return {
    success: true,
    jobDescriptionId,
    title: analysis.title,
    requiredSkills: analysis.requiredSkills?.length || 0,
    preferredSkills: analysis.preferredSkills?.length || 0,
  };
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const jdAnalysisWorker = new Worker<JDAnalysisJobData>(
  QUEUE_NAMES.JD_ANALYSIS,
  processJDAnalysis,
  {
    connection: redis,
    concurrency: 2,
    limiter: {
      max: 20,
      duration: 60000,
    },
  }
);

jdAnalysisWorker.on('completed', (job) => {
  console.log(`[JDAnalysis] Job ${job.id} completed for JD ${job.data.jobDescriptionId}`);
});

jdAnalysisWorker.on('failed', (job, err) => {
  console.error(`[JDAnalysis] Job ${job?.id} failed:`, err);
});

jdAnalysisWorker.on('error', (err) => {
  console.error('[JDAnalysis] Worker error:', err);
});

console.log('[JDAnalysis] Worker started');