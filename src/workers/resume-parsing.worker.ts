// Resume Parsing Worker - BullMQ Worker for PDF/DOCX/TXT parsing
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, ResumeParsingJobData, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';

// ============================================
// PDF/DOCX PARSING UTILITIES
// ============================================

async function parsePDF(filePath: string): Promise<string> {
  // Dynamic import for pdf-parse (avoid issues with workers)
  // @ts-expect-error pdf-parse has no types
  const pdfParse = (await import('pdf-parse')).default;
  const fs = await import('fs');
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);
  return data.text;
}

async function parseDOCX(filePath: string): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

async function parseTXT(filePath: string): Promise<string> {
  const fs = await import('fs');
  return fs.readFileSync(filePath, 'utf-8');
}

async function parseResumeFile(filePath: string, mimeType: string): Promise<string> {
  switch (mimeType) {
    case 'application/pdf':
      return parsePDF(filePath);
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return parseDOCX(filePath);
    case 'text/plain':
      return parseTXT(filePath);
    default:
      throw new Error(`Unsupported file type: ${mimeType}`);
  }
}

// ============================================
// SKILL EXTRACTION & NORMALIZATION
// ============================================

const KNOWN_SKILLS = [
  // Languages
  'Java', 'Python', 'JavaScript', 'TypeScript', 'C#', 'C++', 'Go', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'Scala',
  // Frameworks
  'Spring Boot', 'Spring', 'Django', 'Flask', 'FastAPI', 'Node.js', 'Express', 'React', 'Vue', 'Angular', 'Next.js', 'Nuxt',
  '.NET', 'ASP.NET', 'Rails', 'Laravel',
  // Cloud & DevOps
  'AWS', 'Azure', 'GCP', 'Google Cloud', 'Kubernetes', 'Docker', 'Terraform', 'Ansible', 'Jenkins', 'GitLab CI', 'GitHub Actions',
  'CircleCI', 'Prometheus', 'Grafana', 'ELK', 'Datadog', 'Helm', 'Istio', 'ArgoCD',
  // Databases
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Cassandra', 'DynamoDB', 'Snowflake', 'BigQuery', 'Elasticsearch', 'OpenSearch',
  // Data & ML
  'PySpark', 'Spark', 'Kafka', 'Airflow', 'Databricks', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy',
  // Architecture
  'Microservices', 'REST', 'GraphQL', 'gRPC', 'Event Driven', 'Serverless', 'CI/CD', 'TDD', 'DDD',
];

function extractSkills(text: string): string[] {
  const foundSkills = new Set<string>();
  const lowerText = text.toLowerCase();

  for (const skill of KNOWN_SKILLS) {
    // Match whole words or common variations
    const regex = new RegExp(`\\b${skill.replace(/\./g, '\\.').replace(/\+/g, '\\+').replace(/#/g, '\\#')}\\b`, 'i');
    if (regex.test(text)) {
      foundSkills.add(skill);
    }
  }

  return Array.from(foundSkills);
}

function extractExperience(text: string): number {
  // Look for patterns like "X years", "X yrs", "X year experience"
  const patterns = [
    /(\d+(?:\.\d+)?)\s*years?\s*(?:of\s*)?experience/i,
    /(\d+(?:\.\d+)?)\s*yrs?\s*(?:of\s*)?experience/i,
    /experience\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*years?/i,
    /(\d+(?:\.\d+)?)\+\s*years?/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return parseFloat(match[1]);
    }
  }

  // Fallback: estimate from graduation date or job history length
  return 0;
}

function extractEducation(text: string): string {
  const degrees = [
    'PhD', 'Ph.D.', 'Doctorate',
    'M.S.', 'MS', 'M.Sc.', 'Master', 'MBA',
    'B.S.', 'BS', 'B.Sc.', 'Bachelor', 'B.E.', 'B.Tech',
    'Associate', 'Diploma',
  ];

  for (const degree of degrees) {
    const regex = new RegExp(`\\b${degree}\\b`, 'i');
    const match = text.match(regex);
    if (match) {
      // Try to get surrounding context (university)
      const idx = text.indexOf(match[0]);
      const context = text.substring(Math.max(0, idx - 50), idx + 100);
      return context.trim();
    }
  }
  return '';
}

function extractContactInfo(text: string): { email?: string; phone?: string; linkedin?: string } {
  const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
  const phoneMatch = text.match(/(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const linkedinMatch = text.match(/linkedin\.com\/in\/[\w-]+/i);

  return {
    email: emailMatch?.[0],
    phone: phoneMatch?.[0],
    linkedin: linkedinMatch?.[0],
  };
}

// ============================================
// WORKER PROCESSOR
// ============================================

async function processResumeParsing(job: Job<ResumeParsingJobData>) {
  const { resumeId, candidateId, companyId, filePath, fileName, mimeType } = job.data;

  console.log(`[ResumeParsing] Processing resume ${resumeId} for candidate ${candidateId}`);

  // Update job progress
  await job.updateProgress(10);

  // 1. Parse file content
  let rawText: string;
  try {
    rawText = await parseResumeFile(filePath, mimeType);
  } catch (error) {
    console.error(`[ResumeParsing] Failed to parse file:`, error);
    throw new Error(`File parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  await job.updateProgress(30);

  // 2. Extract structured data
  const skills = extractSkills(rawText);
  const experience = extractExperience(rawText);
  const education = extractEducation(rawText);
  const contact = extractContactInfo(rawText);

  await job.updateProgress(60);

  // 3. Update Resume record with parsed text
  await prisma.resume.update({
    where: { id: resumeId },
    data: {
      extractedData: {
        rawText,
        skills,
        experience,
        education,
        contact,
        extractedAt: new Date().toISOString(),
      },
      parsingStatus: 'COMPLETED',
    },
  });

  await job.updateProgress(75);

  // 4. Update Candidate with extracted info
  await prisma.candidate.update({
    where: { id: candidateId },
    data: {
      secondarySkills: { set: skills },
      totalExperience: experience || 0,
      education: education ? [{ degree: education, institution: '', year: null }] : undefined,
      email: contact.email || undefined,
      phone: contact.phone || undefined,
      linkedIn: contact.linkedin || undefined,
      // qualityScore is not a field on Candidate
    },
  });

  await job.updateProgress(90);

  // 5. Enqueue embedding generation for vector search
  const { enqueueEmbeddingGeneration } = await import('../lib/queue');
  await enqueueEmbeddingGeneration({
    entityType: 'candidate',
    entityId: candidateId,
    companyId,
    text: `${rawText}\n\nSkills: ${skills.join(', ')}`,
    model: 'text-embedding-3-large',
  });

  // 5.5 Log AI usage (placeholder for embedding generation)
  // Log AI usage would go here if we had token counts from parsing

  // 6. Audit log
  await createAuditLog({
    companyId,
    action: 'RESUME_UPLOADED',
    entityType: 'Resume',
    entityId: resumeId,
    newValues: { skillsCount: skills.length, experience, wordCount: rawText.split(/\s+/).length },
  });

  await job.updateProgress(100);

  return {
    success: true,
    resumeId,
    candidateId,
    skillsExtracted: skills.length,
    experience,
    wordCount: rawText.split(/\s+/).length,
  };
}

function calculateQualityScore(skillCount: number, experience: number, textLength: number): number {
  let score = 50; // base
  score += Math.min(skillCount * 2, 30); // up to 30 for skills
  score += Math.min(experience * 2, 20); // up to 20 for experience
  score += Math.min(textLength / 100, 15); // up to 15 for content richness
  return Math.min(Math.round(score), 100);
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const resumeParsingWorker = new Worker<ResumeParsingJobData>(
  QUEUE_NAMES.RESUME_PARSING,
  processResumeParsing,
  {
    connection: redis,
    concurrency: 3,
    limiter: {
      max: 10,
      duration: 60000, // 10 jobs per minute max
    },
  }
);

// Event handlers
resumeParsingWorker.on('completed', (job) => {
  console.log(`[ResumeParsing] Job ${job.id} completed for resume ${job.data.resumeId}`);
});

resumeParsingWorker.on('failed', (job, err) => {
  console.error(`[ResumeParsing] Job ${job?.id} failed:`, err);
});

resumeParsingWorker.on('error', (err) => {
  console.error('[ResumeParsing] Worker error:', err);
});

console.log('[ResumeParsing] Worker started');