// ATS Check Worker - Comprehensive ATS compatibility analysis
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, ATSCheckJobData, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';
import { OpenAI } from 'openai';

// ============================================
// OPENAI CLIENT
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const ATS_MODEL = 'gpt-4o-mini';

// ============================================
// TYPE DEFINITIONS
// ============================================

interface ATSCheckResult {
  overallScore: number;
  passed: boolean;
  categories: {
    keywordMatching: CategoryResult;
    formatting: CategoryResult;
    structure: CategoryResult;
    readability: CategoryResult;
    contactInfo: CategoryResult;
    fileCompatibility: CategoryResult;
  };
  issues: ATSSue[];
  recommendations: string[];
  metadata: {
    model: string;
    tokensUsed: number;
    processingTime: number;
  };
}

interface CategoryResult {
  score: number;
  passed: boolean;
  details: string[];
}

interface ATSSue {
  severity: 'critical' | 'major' | 'minor' | 'info';
  category: string;
  message: string;
  location?: string;
  suggestion: string;
}

// ============================================
// ATS ANALYSIS PROMPT
// ============================================

const ATS_ANALYSIS_PROMPT = `You are an expert ATS (Applicant Tracking System) compatibility analyzer.
Analyze the tailored resume against the job description for ATS parsing and ranking success.

TAILORED RESUME CONTENT:
{RESUME}

JOB DESCRIPTION:
Title: {JD_TITLE}
Required Skills: {JD_REQUIRED_SKILLS}
Preferred Skills: {JD_PREFERRED_SKILLS}
Responsibilities: {JD_RESPONSIBILITIES}
Tech Stack: {JD_TECH_STACK}
Experience Required: {JD_EXPERIENCE}
Certifications: {JD_CERTIFICATIONS}

Analyze and return ONLY valid JSON:
{
  "overallScore": number (0-100),
  "passed": boolean (score >= 70),
  "categories": {
    "keywordMatching": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    },
    "formatting": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    },
    "structure": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    },
    "readability": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    },
    "contactInfo": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    },
    "fileCompatibility": {
      "score": number,
      "passed": boolean,
      "details": ["detail 1", "detail 2"]
    }
  },
  "issues": [
    {
      "severity": "critical|major|minor|info",
      "category": "category name",
      "message": "specific issue description",
      "location": "section/field where issue occurs",
      "suggestion": "how to fix"
    }
  ],
  "recommendations": ["recommendation 1", "recommendation 2"]
}

EVALUATION CRITERIA:

1. KEYWORD MATCHING (25% weight):
   - Required skills from JD present in resume skills/experience
   - Preferred skills present
   - Tech stack keywords present
   - Action verbs matching responsibilities
   - No keyword stuffing (natural density)

2. FORMATTING (20% weight):
   - Standard section headers (Summary, Experience, Education, Skills, Projects, Certifications)
   - No tables, columns, text boxes, graphics
   - Consistent bullet points (standard • or -)
   - Standard date formats (MM/YYYY or Month YYYY)
   - No special characters that break parsers
   - Font: standard (Arial, Calibri, Times New Roman)

3. STRUCTURE (20% weight):
   - Clear hierarchy: Header > Summary > Experience > Education > Skills > Projects > Certifications
   - Reverse chronological experience
   - Each role: Company, Title, Dates, Description bullets
   - Education: Degree, Institution, Graduation Year
   - Skills grouped logically (Technical, Soft, Tools)

4. READABILITY (15% weight):
   - Concise bullets (1-2 lines each)
   - Action-oriented language
   - Quantified achievements where possible
   - No dense paragraphs
   - Consistent tense (past for past roles, present for current)

5. CONTACT INFO (10% weight):
   - Name prominently at top
   - Professional email
   - Phone number
   - LinkedIn profile URL
   - Location (City, State)
   - No headers/footers with contact info

6. FILE COMPATIBILITY (10% weight):
   - Content extracts cleanly as plain text
   - No embedded images/logos
   - No password protection
   - Standard encoding (UTF-8)
   - If PDF: text-based not scanned`;

function buildPrompt(resumeContent: string, jd: any): string {
  return ATS_ANALYSIS_PROMPT
    .replace('{RESUME}', resumeContent.slice(0, 15000))
    .replace('{JD_TITLE}', jd.title)
    .replace('{JD_REQUIRED_SKILLS}', jd.requiredSkills.join(', '))
    .replace('{JD_PREFERRED_SKILLS}', jd.preferredSkills.join(', '))
    .replace('{JD_RESPONSIBILITIES}', jd.responsibilities.join('; '))
    .replace('{JD_TECH_STACK}', jd.technologies.join(', '))
    .replace('{JD_EXPERIENCE}', jd.yearsExperience)
    .replace('{JD_CERTIFICATIONS}', jd.certifications.join(', '));
}

// ============================================
// KEYWORD EXTRACTION & MATCHING (ALGORITHMIC)
// ============================================

function extractKeywords(text: string): string[] {
  // Extract technical terms, skills, technologies
  const technicalPatterns = [
    /\b[A-Z][a-z]+(?:\.[a-z]+)?\b/g, // CamelCase, dot notation
    /\b[A-Z]{2,}\b/g, // Acronyms
    /\b\w+(?:\.\w+)+\b/g, // Dotted notation
  ];

  const keywords = new Set<string>();
  for (const pattern of technicalPatterns) {
    const matches = text.match(pattern) || [];
    matches.forEach(m => keywords.add(m.toLowerCase()));
  }

  // Add common tech keywords
  const techKeywords = [
    'javascript', 'typescript', 'python', 'java', 'react', 'node', 'aws', 'azure', 'docker',
    'kubernetes', 'sql', 'nosql', 'api', 'rest', 'graphql', 'microservices', 'ci/cd',
    'agile', 'scrum', 'git', 'jenkins', 'terraform', 'ansible', 'kafka', 'redis',
    'postgresql', 'mongodb', 'elasticsearch', 'spark', 'hadoop', 'tensorflow', 'pytorch',
  ];

  const lowerText = text.toLowerCase();
  techKeywords.forEach(kw => {
    if (lowerText.includes(kw)) keywords.add(kw);
  });

  return Array.from(keywords);
}

function calculateKeywordMatch(resumeKeywords: string[], jdKeywords: string[]): {
  score: number;
  matched: string[];
  missing: string[];
} {
  const resumeSet = new Set(resumeKeywords.map(k => k.toLowerCase()));
  const matched = jdKeywords.filter(k => resumeSet.has(k.toLowerCase()));
  const missing = jdKeywords.filter(k => !resumeSet.has(k.toLowerCase()));
  const score = jdKeywords.length > 0 ? Math.round((matched.length / jdKeywords.length) * 100) : 100;
  return { score, matched, missing };
}

// ============================================
// WORKER PROCESSOR
// ============================================

async function processATSCheck(job: Job<ATSCheckJobData>) {
  const { resumeId, jobDescriptionId, companyId, tailoredContent } = job.data;

  console.log(`[ATSCheck] Analyzing resume ${resumeId} for JD ${jobDescriptionId}`);

  await job.updateProgress(10);

  // 1. Fetch Job Description for keyword analysis
  const jd = await prisma.jobDescription.findUnique({
    where: { id: jobDescriptionId, companyId },
    select: {
      id: true,
      title: true,
      requiredSkills: true,
      preferredSkills: true,
      responsibilities: true,
      technologies: true,
      yearsExperience: true,
      certifications: true,
    },
  });

  if (!jd) throw new Error('Job Description not found');

  await job.updateProgress(20);

  // 2. Algorithmic keyword analysis
  const jdKeywords = [
    ...jd.requiredSkills,
    ...jd.preferredSkills,
    ...jd.technologies,
    ...jd.responsibilities.flatMap(r => r.split(/\s+/).filter(w => w.length > 3)),
    ...jd.certifications,
  ];

  const resumeKeywords = extractKeywords(tailoredContent);
  const keywordMatch = calculateKeywordMatch(resumeKeywords, jdKeywords);

  await job.updateProgress(40);

  // 3. LLM-based comprehensive ATS analysis
  const prompt = buildPrompt(tailoredContent, jd);

  const response = await openai.chat.completions.create({
    model: ATS_MODEL,
    messages: [
      { role: 'system', content: 'You are an expert ATS analyzer. Return only valid JSON. Be thorough but fair.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' },
    max_tokens: 3000,
  });

  await job.updateProgress(70);

  let analysis: ATSCheckResult;
  try {
    analysis = JSON.parse(response.choices[0].message.content || '{}');
  } catch (error) {
    console.error('[ATSCheck] Failed to parse AI response:', error);
    throw new Error('Invalid JSON from ATS analysis');
  }

  // 4. Blend algorithmic keyword score with LLM analysis
  const blendedScore = Math.round(
    analysis.overallScore * 0.7 + keywordMatch.score * 0.3
  );

  analysis.overallScore = blendedScore;
  analysis.passed = blendedScore >= 70;

  // Add keyword matching details to issues if significant gaps
  if (keywordMatch.missing.length > 0) {
    keywordMatch.missing.slice(0, 10).forEach(missing => {
      analysis.issues.push({
        severity: jd.requiredSkills.includes(missing) ? 'critical' : 'major',
        category: 'keywordMatching',
        message: `Missing keyword from JD: "${missing}"`,
        location: 'skills/experience sections',
        suggestion: `Add "${missing}" to skills or incorporate into experience bullets if genuinely experienced`,
      });
    });
  }

  await job.updateProgress(85);

  // 5. Log AI usage
  if (response.usage) {
    await prisma.aIUsageLog.create({
      data: {
        companyId,
        userId: '', // Would need actual user from context
        operation: 'ATS_CHECK',
        model: ATS_MODEL,
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens,
        estimatedCost: (response.usage.prompt_tokens / 1_000_000) * 0.15 + (response.usage.completion_tokens / 1_000_000) * 0.60,
        duration: 0,
        status: 'success',
        metadata: { resumeId, jobDescriptionId, score: blendedScore },
      },
    });
  }

  // 6. Update resume with ATS score
  await prisma.resume.update({
    where: { id: resumeId },
    data: {
      atsScore: blendedScore,
      atsDetails: {
        overallScore: blendedScore,
        passed: analysis.passed,
        categories: analysis.categories,
        issues: analysis.issues,
        recommendations: analysis.recommendations,
        keywordMatch: {
          score: keywordMatch.score,
          matched: keywordMatch.matched,
          missing: keywordMatch.missing,
        },
        analyzedAt: new Date().toISOString(),
      } as any,
    },
  });

  await job.updateProgress(95);

  // 7. Audit log
  await createAuditLog({
    companyId,
    action: 'RESUME_UPLOADED',
    entityType: 'Resume',
    entityId: resumeId,
    newValues: {
      jobDescriptionId,
      overallScore: blendedScore,
      passed: analysis.passed,
      criticalIssues: analysis.issues.filter(i => i.severity === 'critical').length,
      majorIssues: analysis.issues.filter(i => i.severity === 'major').length,
    },
  });

  await job.updateProgress(100);

  return {
    success: true,
    resumeId,
    overallScore: blendedScore,
    passed: analysis.passed,
    issuesCount: analysis.issues.length,
    criticalIssues: analysis.issues.filter(i => i.severity === 'critical').length,
    keywordMatchScore: keywordMatch.score,
    recommendations: analysis.recommendations,
  };
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const atsCheckWorker = new Worker<ATSCheckJobData>(
  QUEUE_NAMES.ATS_CHECK,
  processATSCheck,
  {
    connection: redis,
    concurrency: 2,
    limiter: {
      max: 20,
      duration: 60000,
    },
  }
);

atsCheckWorker.on('completed', (job) => {
  console.log(`[ATSCheck] Job ${job.id} completed - Resume ${job.data.resumeId}: ${job.returnvalue?.overallScore}%`);
});

atsCheckWorker.on('failed', (job, err) => {
  console.error(`[ATSCheck] Job ${job?.id} failed:`, err);
});

atsCheckWorker.on('error', (err) => {
  console.error('[ATSCheck] Worker error:', err);
});

console.log('[ATSCheck] Worker started');