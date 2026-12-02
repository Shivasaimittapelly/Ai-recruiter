// Resume Tailoring Worker - AI-powered resume tailoring with hallucination prevention
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, ResumeTailoringJobData, TailoringOptions, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';
import { OpenAI } from 'openai';

// ============================================
// OPENAI CLIENT
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const TAILORING_MODEL = 'gpt-4o';
const VERIFICATION_MODEL = 'gpt-4o-mini';

// ============================================
// TYPE DEFINITIONS
// ============================================

interface CandidateProfile {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle?: string;
  email?: string;
  phone?: string;
  linkedIn?: string;
  currentLocation?: string;
  totalExperience?: number;
  secondarySkills: string[];
  primarySkill?: string;
  currentCompany?: string;
  education?: any[];
  certifications?: any[];
}

function getCandidateName(c: CandidateProfile): string {
  return `${c.firstName} ${c.lastName}`;
}

interface ResumeData {
  id: string;
  version: number;
  rawText: string;
  parsedData: {
    skills: string[];
    experience: number;
    education: string;
    contact: { email?: string; phone?: string; linkedin?: string };
    workHistory: WorkHistoryEntry[];
    projects: ProjectEntry[];
  };
}

interface WorkHistoryEntry {
  company: string;
  title: string;
  startDate: string;
  endDate?: string;
  description: string[];
  technologies: string[];
  [key: string]: any;
}

interface ProjectEntry {
  name: string;
  description: string;
  technologies: string[];
  link?: string;
  [key: string]: any;
}

interface JDData {
  id: string;
  title: string;
  aiSummary: string;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  yearsExperience: string;
  technologies: string[];
  softSkills: string[];
  domainKnowledge: string[];
  certifications: string[];
  employmentType: string;
  locationType: string;
  location: string;
}

interface TailoredSection {
  section: string;
  originalContent: string;
  tailoredContent: string;
  changes: string[];
  confidence: number;
  [key: string]: any;
}

interface TailoringResult {
  tailoredResume: {
    header: string;
    summary: string;
    skills: string[];
    experience: WorkHistoryEntry[];
    projects: ProjectEntry[];
    education: string;
    certifications: string[];
  };
  sections: TailoredSection[];
  atsScore: number;
  warnings: string[];
  metadata: {
    model: string;
    tokensUsed: number;
    processingTime: number;
  };
}

// ============================================
// HALLUCINATION PREVENTION - VERIFICATION
// ============================================

async function verifyNoHallucination(
  originalData: CandidateProfile & { resume: any },
  tailoredContent: string,
  jd: JDData,
  companyId: string
): Promise<{ verified: boolean; issues: string[]; confidence: number }> {
  const candidateName = getCandidateName(originalData);
  const parsedData = originalData.resume.extractedData || {};
  const workHistory = parsedData.workHistory || [];
  const projects = parsedData.projects || [];

  const verificationPrompt = `You are a fact-checker for resume tailoring. Verify that the TAILORED RESUME contains NO information not present in the ORIGINAL RESUME or CANDIDATE PROFILE.

ORIGINAL CANDIDATE DATA:
Name: ${candidateName}
Title: ${originalData.jobTitle || ''}
Experience: ${originalData.totalExperience || 0} years
Skills: ${originalData.secondarySkills.join(', ')}
Education: ${JSON.stringify(originalData.education || [])}
Certifications: ${JSON.stringify(originalData.certifications || [])}
Company: ${originalData.currentCompany || 'Not specified'}

ORIGINAL RESUME WORK HISTORY:
${workHistory.map((w: any) =>
  `${w.title} at ${w.company} (${w.startDate} - ${w.endDate || 'Present'})\n${w.description.join('\n')}\nTech: ${w.technologies.join(', ')}`
).join('\n\n')}

ORIGINAL RESUME PROJECTS:
${projects.map((p: any) =>
  `${p.name}: ${p.description}\nTech: ${p.technologies.join(', ')}`
).join('\n\n')}

JOB DESCRIPTION REQUIREMENTS (for context only - do NOT add these as candidate's experience):
Required Skills: ${jd.requiredSkills.join(', ')}
Preferred Skills: ${jd.preferredSkills.join(', ')}
Responsibilities: ${jd.responsibilities.join('; ')}

TAILORED RESUME TO VERIFY:
${tailoredContent}

Check each claim in the tailored resume against the original data. Flag ANY:
1. Skills claimed that aren't in original skills list
2. Experience years inflated beyond original
3. Companies/roles not in original work history
4. Projects not in original projects
5. Degrees/certifications not in original education
6. Specific achievements/metrics not in original descriptions

Return JSON:
{
  "verified": boolean,
  "issues": ["specific issue 1", "specific issue 2"],
  "confidence": number (0-100)
}`;

  try {
    const response = await openai.chat.completions.create({
      model: VERIFICATION_MODEL,
      messages: [
        { role: 'system', content: 'You are a strict fact-checker. Return only valid JSON. Be conservative - flag anything uncertain.' },
        { role: 'user', content: verificationPrompt },
      ],
      temperature: 0,
      response_format: { type: 'json_object' },
      max_tokens: 1500,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    // Log AI usage
    if (response.usage) {
      await prisma.aIUsageLog.create({
        data: {
          companyId,
          userId: originalData.id,
          operation: 'RESUME_TAILORING_VERIFICATION',
          model: VERIFICATION_MODEL,
          inputTokens: response.usage.prompt_tokens,
          outputTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
          estimatedCost: (response.usage.prompt_tokens / 1_000_000) * 0.15 + (response.usage.completion_tokens / 1_000_000) * 0.60,
          duration: 0,
          status: 'success',
          metadata: { candidateId: originalData.id, jobDescriptionId: jd.id },
        },
      });
    }

    return {
      verified: result.verified ?? false,
      issues: result.issues ?? ['Verification failed'],
      confidence: Math.max(0, Math.min(100, result.confidence ?? 50)),
    };
  } catch (error) {
    console.error('[ResumeTailoring] Verification failed:', error);
    return {
      verified: false,
      issues: ['Verification service unavailable'],
      confidence: 0,
    };
  }
}

// ============================================
// RESUME TAILORING - MAIN LLM CALL
// ============================================

async function generateTailoredResume(
  candidate: CandidateProfile,
  resume: any,
  jd: JDData,
  options: TailoringOptions
): Promise<TailoringResult> {
  const startTime = Date.now();
  const candidateName = getCandidateName(candidate);
  const parsedData = resume.extractedData || {};
  const rawText = JSON.stringify(parsedData, null, 2);
  const workHistory = parsedData.workHistory || [];
  const projects = parsedData.projects || [];

  const tailoringPrompt = `You are an expert technical resume writer. Tailor the candidate's resume for the specific job description.

CANDIDATE PROFILE:
Name: ${candidateName}
Current Title: ${candidate.jobTitle || ''}
Email: ${candidate.email || ''}
Phone: ${candidate.phone || ''}
LinkedIn: ${candidate.linkedIn || ''}
Location: ${candidate.currentLocation || ''}
Years Experience: ${candidate.totalExperience || 0}
Primary Skill: ${candidate.primarySkill || ''}
All Skills: ${candidate.secondarySkills.join(', ')}
Education: ${JSON.stringify(candidate.education || [])}
Certifications: ${JSON.stringify(candidate.certifications || [])}
Current Company: ${candidate.currentCompany || ''}

ORIGINAL RESUME CONTENT:
${rawText}

PARSED WORK HISTORY:
${workHistory.map((w: any, i: number) =>
  `${i+1}. ${w.title} at ${w.company} (${w.startDate} - ${w.endDate || 'Present'})
   Description: ${w.description.join('; ')}
   Technologies: ${w.technologies.join(', ')}`
).join('\n\n')}

PARSED PROJECTS:
${projects.map((p: any, i: number) =>
  `${i+1}. ${p.name}: ${p.description} | Tech: ${p.technologies.join(', ')}`
).join('\n')}

JOB DESCRIPTION:
Title: ${jd.title}
Summary: ${jd.aiSummary}
Required Skills: ${jd.requiredSkills.join(', ')}
Preferred Skills: ${jd.preferredSkills.join(', ')}
Responsibilities: ${jd.responsibilities.join('; ')}
Experience Required: ${jd.yearsExperience}
Tech Stack: ${jd.technologies.join(', ')}
Soft Skills: ${jd.softSkills.join(', ')}
Domain Knowledge: ${jd.domainKnowledge.join(', ')}
Certifications: ${jd.certifications.join(', ')}
Employment Type: ${jd.employmentType}
Location: ${jd.locationType} - ${jd.location}

TAILORING OPTIONS:
- Length: ${options.length}
- Style: ${options.style}
- Emphasis: ${options.emphasis}
- Format: ${options.format}

CRITICAL RULES - DO NOT VIOLATE:
1. NEVER invent skills, experiences, companies, projects, degrees, or certifications not in original data
2. NEVER inflate years of experience beyond ${candidate.totalExperience || 0}
3. NEVER add specific metrics/achievements not in original descriptions
4. ONLY rephrase, reorder, emphasize, and highlight existing content
5. Match JD keywords by mapping candidate's ACTUAL skills to JD requirements
6. If candidate lacks a required skill, do NOT add it - instead emphasize related/transferable skills
7. Keep all contact info, dates, company names exactly as original

OUTPUT FORMAT - Return ONLY valid JSON:
{
  "tailoredResume": {
    "header": "Name | Title | Email | Phone | LinkedIn | Location",
    "summary": "2-3 sentence professional summary tailored to JD",
    "skills": ["skill1", "skill2", ...] // Ordered by relevance to JD, ONLY from candidate's actual skills
    "experience": [
      {
        "company": "exact original company name",
        "title": "exact original title",
        "startDate": "exact original date",
        "endDate": "exact original date or Present",
        "description": ["bullet 1", "bullet 2", ...], // Rephrased to match JD keywords
        "technologies": ["tech1", "tech2", ...] // ONLY from original
      }
    ],
    "projects": [
      {
        "name": "exact original project name",
        "description": "rephrased description matching JD",
        "technologies": ["tech1", "tech2", ...], // ONLY from original
        "link": "original link if any"
      }
    ],
    "education": "exact original education",
    "certifications": ["exact original certifications"]
  },
  "sections": [
    {
      "section": "summary",
      "originalContent": "original summary text",
      "tailoredContent": "new summary",
      "changes": ["change 1", "change 2"],
      "confidence": 95
    }
  ],
  "warnings": ["warning if any skill gaps", "warning if experience gap"],
  "atsScore": 85 // Estimated ATS compatibility 0-100
}`;

  try {
    const response = await openai.chat.completions.create({
      model: TAILORING_MODEL,
      messages: [
        { role: 'system', content: 'You are an expert resume writer. Return ONLY valid JSON. Never hallucinate. Only rephrase existing content.' },
        { role: 'user', content: tailoringPrompt },
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' },
      max_tokens: 4000,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    const processingTime = Date.now() - startTime;

    // Log AI usage
    if (response.usage) {
      await prisma.aIUsageLog.create({
        data: {
          companyId: candidate.id, // Will be overridden by caller with actual companyId
          userId: candidate.id, // Using candidateId as placeholder
          operation: 'RESUME_TAILORING',
          model: TAILORING_MODEL,
          inputTokens: response.usage.prompt_tokens,
          outputTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
          estimatedCost: (response.usage.prompt_tokens / 1_000_000) * 2.50 + (response.usage.completion_tokens / 1_000_000) * 10.00,
          duration: 0,
          status: 'success',
          metadata: { candidateId: candidate.id, jobDescriptionId: jd.id },
        },
      });
    }

    return {
      ...result,
      metadata: {
        model: TAILORING_MODEL,
        tokensUsed: response.usage?.total_tokens || 0,
        processingTime,
      },
    };
  } catch (error) {
    console.error('[ResumeTailoring] Generation failed:', error);
    throw new Error(`Tailoring generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// ============================================
// ATS SCORE CALCULATION
// ============================================

async function calculateATSScore(
  tailoredResume: any,
  jd: JDData
): Promise<{ score: number; feedback: string[] }> {
  const atsPrompt = `Analyze this tailored resume for ATS compatibility against the job description.

TAILORED RESUME:
Summary: ${tailoredResume.summary}
Skills: ${tailoredResume.skills.join(', ')}
Experience: ${tailoredResume.experience.map((e: any) => `${e.title} at ${e.company}: ${e.description.join('; ')}`).join('\n')}
Projects: ${tailoredResume.projects.map((p: any) => `${p.name}: ${p.description}`).join('\n')}

JOB DESCRIPTION:
Required Skills: ${jd.requiredSkills.join(', ')}
Preferred Skills: ${jd.preferredSkills.join(', ')}
Responsibilities: ${jd.responsibilities.join('; ')}
Tech Stack: ${jd.technologies.join(', ')}

Return JSON:
{
  "score": number (0-100),
  "feedback": ["feedback item 1", "feedback item 2"]
}

Check for:
- Keyword matching (required skills present)
- Standard section headers
- No graphics/tables/columns
- Standard date formats
- Clear contact info
- Action verbs in bullets
- Quantified achievements where possible`;

  try {
    const response = await openai.chat.completions.create({
      model: VERIFICATION_MODEL,
      messages: [
        { role: 'system', content: 'You are an ATS analyzer. Return only valid JSON.' },
        { role: 'user', content: atsPrompt },
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' },
      max_tokens: 1000,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    if (response.usage) {
      await prisma.aIUsageLog.create({
        data: {
          companyId: '', // Will be set by caller
          userId: '', // Will be set by caller
          operation: 'ATS_CHECK',
          model: VERIFICATION_MODEL,
          inputTokens: response.usage.prompt_tokens,
          outputTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
          estimatedCost: (response.usage.prompt_tokens / 1_000_000) * 0.15 + (response.usage.completion_tokens / 1_000_000) * 0.60,
          duration: 0,
          status: 'success',
          metadata: { jobDescriptionId: jd.id },
        },
      });
    }

    return {
      score: Math.max(0, Math.min(100, result.score || 70)),
      feedback: result.feedback || [],
    };
  } catch (error) {
    console.error('[ResumeTailoring] ATS check failed:', error);
    return { score: 70, feedback: ['ATS analysis unavailable'] };
  }
}

// ============================================
// WORKER PROCESSOR
// ============================================

async function processResumeTailoring(job: Job<ResumeTailoringJobData>) {
  const { candidateId, jobDescriptionId, companyId, options, userId } = job.data;

  console.log(`[ResumeTailoring] Tailoring resume for candidate ${candidateId} against JD ${jobDescriptionId}`);

  await job.updateProgress(10);

  // 1. Fetch candidate profile
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId, companyId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      jobTitle: true,
      email: true,
      phone: true,
      linkedIn: true,
      currentLocation: true,
      totalExperience: true,
      secondarySkills: true,
      primarySkill: true,
      currentCompany: true,
      education: true,
      certifications: true,
    },
  });

  if (!candidate) throw new Error('Candidate not found');

  await job.updateProgress(20);

  // 2. Fetch latest resume
  const resume = await prisma.resume.findFirst({
    where: { candidateId, parsingStatus: 'COMPLETED', candidate: { companyId } },
    orderBy: { version: 'desc' },
    select: {
      id: true,
      version: true,
      extractedData: true,
    },
  });

  if (!resume) throw new Error('No parsed resume found for candidate');

  await job.updateProgress(30);

  // 3. Fetch Job Description
  const jd = await prisma.jobDescription.findUnique({
    where: { id: jobDescriptionId, companyId },
    select: {
      id: true,
      title: true,
      aiSummary: true,
      requiredSkills: true,
      preferredSkills: true,
      responsibilities: true,
      yearsExperience: true,
      technologies: true,
      certifications: true,
      employmentType: true,
      location: true,
      extractedData: true,
    },
  });

  if (!jd) throw new Error('Job Description not found');

  await job.updateProgress(40);

  // 4. Generate tailored resume
  const tailoringResult = await generateTailoredResume(
    candidate as any,
    resume as any,
    jd as any,
    options
  );

  await job.updateProgress(60);

  // 5. Verify no hallucination
  const verification = await verifyNoHallucination(
    { ...candidate, resume } as any,
    JSON.stringify(tailoringResult.tailoredResume),
    jd as any,
    companyId
  );

  if (!verification.verified) {
    console.warn('[ResumeTailoring] Hallucination detected:', verification.issues);
    tailoringResult.warnings.push(...verification.issues.map(i => `VERIFICATION: ${i}`));
  }

  await job.updateProgress(75);

  // 6. Calculate ATS score
  const atsResult = await calculateATSScore(tailoringResult.tailoredResume, jd as any);
  tailoringResult.atsScore = atsResult.score;
  tailoringResult.warnings.push(...atsResult.feedback.map(f => `ATS: ${f}`));

  await job.updateProgress(85);

  // 7. Create new resume version with tailored content
  const newVersion = resume.version + 1;
  const candidateName = getCandidateName(candidate as CandidateProfile);
  const tailoredFileName = `tailored-${candidateName.replace(/\s+/g, '-')}-${jd.title.replace(/\s+/g, '-')}-v${newVersion}.json`;

  const tailoredResumeRecord = await prisma.resume.create({
    data: {
      candidateId,
      fileName: tailoredFileName,
      originalName: tailoredFileName,
      filePath: '', // Will be filled when exported
      mimeType: 'application/json',
      fileSize: JSON.stringify(tailoringResult).length,
      fileHash: `tailored-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      extractedData: {
        ...(resume.extractedData as Record<string, any>),
        tailoredForJD: jobDescriptionId,
        tailoredAt: new Date().toISOString(),
        tailoringOptions: options,
        atsScore: atsResult.score,
        verificationIssues: verification.issues,
        sections: tailoringResult.sections,
        tailoredResume: tailoringResult.tailoredResume,
      },
      version: newVersion,
      versionType: 'TAILORED',
      parsingStatus: 'COMPLETED',
      isPrimary: false,
    },
  });

  await job.updateProgress(95);

  // 8. Create audit log
  await createAuditLog({
    companyId,
    userId,
    action: 'RESUME_TAILORED',
    entityType: 'Resume',
    entityId: tailoredResumeRecord.id,
    newValues: {
      candidateId,
      jobDescriptionId,
      version: newVersion,
      atsScore: atsResult.score,
      verificationPassed: verification.verified,
      warnings: tailoringResult.warnings.length,
    },
  });

  // 9. Enqueue ATS check job for detailed analysis
  const { enqueueATSCheck } = await import('../lib/queue');
  await enqueueATSCheck({
    resumeId: tailoredResumeRecord.id,
    jobDescriptionId,
    companyId,
    tailoredContent: JSON.stringify(tailoringResult.tailoredResume),
  });

  await job.updateProgress(100);

  return {
    success: true,
    resumeId: tailoredResumeRecord.id,
    version: newVersion,
    atsScore: atsResult.score,
    verificationPassed: verification.verified,
    verificationIssues: verification.issues,
    warnings: tailoringResult.warnings,
    sectionsModified: tailoringResult.sections.length,
  };
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const resumeTailoringWorker = new Worker<ResumeTailoringJobData>(
  QUEUE_NAMES.RESUME_TAILORING,
  processResumeTailoring,
  {
    connection: redis,
    concurrency: 1, // Sequential due to AI API costs
    limiter: {
      max: 5,
      duration: 60000, // 5 jobs per minute
    },
  }
);

resumeTailoringWorker.on('completed', (job) => {
  console.log(`[ResumeTailoring] Job ${job.id} completed - Resume ${job.returnvalue?.resumeId} v${job.returnvalue?.version}`);
});

resumeTailoringWorker.on('failed', (job, err) => {
  console.error(`[ResumeTailoring] Job ${job?.id} failed:`, err);
});

resumeTailoringWorker.on('error', (err) => {
  console.error('[ResumeTailoring] Worker error:', err);
});

console.log('[ResumeTailoring] Worker started');