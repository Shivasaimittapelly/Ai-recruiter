// BullMQ Queue Configuration and Job Types
import { Queue, QueueEvents, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { prisma } from './db';

// ============================================
// REDIS CONNECTION
// ============================================

export const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
});

redis.on('error', (err: Error) => {
  console.error('[Redis] Connection error:', err);
});

redis.on('connect', () => {
  console.log('[Redis] Connected successfully');
});

// ============================================
// QUEUE NAMES & TYPES
// ============================================

export const QUEUE_NAMES = {
  RESUME_PARSING: 'resume-parsing',
  EMBEDDING_GENERATION: 'embedding-generation',
  JD_ANALYSIS: 'jd-analysis',
  AI_MATCHING: 'ai-matching',
  RESUME_TAILORING: 'resume-tailoring',
  ATS_CHECK: 'ats-check',
  EMAIL_NOTIFICATION: 'email-notification',
  BULK_OPERATIONS: 'bulk-operations',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

// ============================================
// JOB DATA TYPES
// ============================================

export interface ResumeParsingJobData {
  resumeId: string;
  candidateId: string;
  companyId: string;
  filePath: string;
  fileName: string;
  mimeType: string;
}

export interface EmbeddingGenerationJobData {
  entityType: 'candidate' | 'job-description';
  entityId: string;
  companyId: string;
  text: string;
  model?: string;
}

export interface JDAnalysisJobData {
  jobDescriptionId: string;
  companyId: string;
  rawText: string;
}

export interface AIMatchingJobData {
  jobDescriptionId: string;
  companyId: string;
  candidateIds?: string[];
  topK?: number;
  weights?: MatchingWeights;
}

export interface ResumeTailoringJobData {
  candidateId: string;
  jobDescriptionId: string;
  companyId: string;
  options: TailoringOptions;
  userId: string;
}

export interface ATSCheckJobData {
  resumeId: string;
  jobDescriptionId: string;
  companyId: string;
  tailoredContent: string;
}

export interface BulkOperationJobData {
  operation: 'parse' | 'embed' | 'match' | 'tailor';
  entityIds: string[];
  companyId: string;
  userId: string;
  options?: Record<string, unknown>;
}

export interface MatchingWeights {
  requiredSkills: number;
  experience: number;
  responsibilities: number;
  technicalStack: number;
  education: number;
  certifications: number;
}

export interface TailoringOptions {
  length: '1 Page' | '2 Pages' | '3 Pages';
  style: 'ATS Optimized' | 'Professional' | 'Technical Executive';
  emphasis: 'Technical Skills' | 'Leadership' | 'Achievements' | 'Balanced';
  format: 'PDF' | 'DOCX' | 'Both';
  [key: string]: any;
}

// ============================================
// QUEUE INSTANCES
// ============================================

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: 100,
  removeOnFail: 50,
};

export const queues: Record<QueueName, Queue> = {
  [QUEUE_NAMES.RESUME_PARSING]: new Queue(QUEUE_NAMES.RESUME_PARSING, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
  }),
  [QUEUE_NAMES.EMBEDDING_GENERATION]: new Queue(QUEUE_NAMES.EMBEDDING_GENERATION, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
  }),
  [QUEUE_NAMES.JD_ANALYSIS]: new Queue(QUEUE_NAMES.JD_ANALYSIS, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
  }),
  [QUEUE_NAMES.AI_MATCHING]: new Queue(QUEUE_NAMES.AI_MATCHING, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
  }),
  [QUEUE_NAMES.RESUME_TAILORING]: new Queue(QUEUE_NAMES.RESUME_TAILORING, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
  }),
  [QUEUE_NAMES.ATS_CHECK]: new Queue(QUEUE_NAMES.ATS_CHECK, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
  }),
  [QUEUE_NAMES.EMAIL_NOTIFICATION]: new Queue(QUEUE_NAMES.EMAIL_NOTIFICATION, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 5 },
  }),
  [QUEUE_NAMES.BULK_OPERATIONS]: new Queue(QUEUE_NAMES.BULK_OPERATIONS, {
    connection: redis,
    defaultJobOptions: { ...defaultJobOptions, attempts: 1 },
  }),
};

// ============================================
// QUEUE EVENTS & MONITORING
// ============================================

export const queueEvents: Record<QueueName, QueueEvents> = {
  [QUEUE_NAMES.RESUME_PARSING]: new QueueEvents(QUEUE_NAMES.RESUME_PARSING, { connection: redis }),
  [QUEUE_NAMES.EMBEDDING_GENERATION]: new QueueEvents(QUEUE_NAMES.EMBEDDING_GENERATION, { connection: redis }),
  [QUEUE_NAMES.JD_ANALYSIS]: new QueueEvents(QUEUE_NAMES.JD_ANALYSIS, { connection: redis }),
  [QUEUE_NAMES.AI_MATCHING]: new QueueEvents(QUEUE_NAMES.AI_MATCHING, { connection: redis }),
  [QUEUE_NAMES.RESUME_TAILORING]: new QueueEvents(QUEUE_NAMES.RESUME_TAILORING, { connection: redis }),
  [QUEUE_NAMES.ATS_CHECK]: new QueueEvents(QUEUE_NAMES.ATS_CHECK, { connection: redis }),
  [QUEUE_NAMES.EMAIL_NOTIFICATION]: new QueueEvents(QUEUE_NAMES.EMAIL_NOTIFICATION, { connection: redis }),
  [QUEUE_NAMES.BULK_OPERATIONS]: new QueueEvents(QUEUE_NAMES.BULK_OPERATIONS, { connection: redis }),
};

// Log queue events for monitoring
Object.entries(queueEvents).forEach(([name, events]) => {
  events.on('completed', ({ jobId, returnvalue }) => {
    console.log(`[Queue:${name}] Job ${jobId} completed`);
  });
  events.on('failed', ({ jobId, failedReason }) => {
    console.error(`[Queue:${name}] Job ${jobId} failed:`, failedReason);
  });
  events.on('stalled', ({ jobId }) => {
    console.warn(`[Queue:${name}] Job ${jobId} stalled`);
  });
});

// ============================================
// QUEUE SCHEDULERS (for delayed/repeatable jobs)
// ============================================
// Note: QueueScheduler is deprecated in BullMQ v5+. Use Queue with repeat jobs instead.
// Schedulers removed - use queue.add with repeat options for scheduled jobs.

// ============================================
// JOB ENQUEUE HELPERS
// ============================================

/**
 * Fail-fast enqueue: if Redis is unreachable (not installed / down), BullMQ's
 * .add() can hang indefinitely because maxRetriesPerRequest is null. Race it
 * against a short timeout and degrade gracefully instead of blocking the API.
 */
async function safeEnqueue<T>(label: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Redis unavailable')), 3000)
      ),
    ]);
  } catch (err) {
    console.warn(`[Queue:${label}] Enqueue skipped — Redis unavailable:`, (err as Error).message);
    return null;
  }
}

export async function enqueueResumeParsing(data: ResumeParsingJobData) {
  return safeEnqueue(QUEUE_NAMES.RESUME_PARSING, () =>
    queues[QUEUE_NAMES.RESUME_PARSING].add('parse-resume', data, { priority: 10 })
  );
}

export async function enqueueEmbeddingGeneration(data: EmbeddingGenerationJobData) {
  return safeEnqueue(QUEUE_NAMES.EMBEDDING_GENERATION, () =>
    queues[QUEUE_NAMES.EMBEDDING_GENERATION].add('generate-embedding', data, { priority: 5 })
  );
}

export async function enqueueJDAnalysis(data: JDAnalysisJobData) {
  return safeEnqueue(QUEUE_NAMES.JD_ANALYSIS, () =>
    queues[QUEUE_NAMES.JD_ANALYSIS].add('analyze-jd', data, { priority: 10 })
  );
}

export async function enqueueAIMatching(data: AIMatchingJobData) {
  return safeEnqueue(QUEUE_NAMES.AI_MATCHING, () =>
    queues[QUEUE_NAMES.AI_MATCHING].add('match-candidates', data, { priority: 8 })
  );
}

export async function enqueueResumeTailoring(data: ResumeTailoringJobData) {
  return safeEnqueue(QUEUE_NAMES.RESUME_TAILORING, () =>
    queues[QUEUE_NAMES.RESUME_TAILORING].add('tailor-resume', data, { priority: 7 })
  );
}

export async function enqueueATSCheck(data: ATSCheckJobData) {
  return safeEnqueue(QUEUE_NAMES.ATS_CHECK, () =>
    queues[QUEUE_NAMES.ATS_CHECK].add('check-ats', data, { priority: 6 })
  );
}

export async function enqueueBulkOperation(data: BulkOperationJobData) {
  return safeEnqueue(QUEUE_NAMES.BULK_OPERATIONS, () =>
    queues[QUEUE_NAMES.BULK_OPERATIONS].add('bulk-operation', data, { priority: 1 })
  );
}

export async function enqueueEmailNotification(
  to: string,
  subject: string,
  html: string,
  companyId: string,
  priority: number = 3
) {
  return safeEnqueue(QUEUE_NAMES.EMAIL_NOTIFICATION, () =>
    queues[QUEUE_NAMES.EMAIL_NOTIFICATION].add('send-email', {
      to,
      subject,
      html,
      companyId,
    }, { priority })
  );
}

// ============================================
// QUEUE HEALTH & STATS
// ============================================

export async function getQueueStats(queueName: QueueName) {
  const queue = queues[queueName];
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount(),
  ]);

  return {
    name: queueName,
    waiting,
    active,
    completed,
    failed,
    delayed,
    total: waiting + active + completed + failed + delayed,
  };
}

export async function getAllQueueStats() {
  const stats = await Promise.all(
    Object.values(QUEUE_NAMES).map(name => getQueueStats(name))
  );
  return stats;
}

export async function pauseQueue(queueName: QueueName) {
  return queues[queueName].pause();
}

export async function resumeQueue(queueName: QueueName) {
  return queues[queueName].resume();
}

export async function cleanQueue(queueName: QueueName, grace: number = 86400000) {
  return queues[queueName].clean(grace, 100, 'completed');
}

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

export async function closeQueues() {
  await Promise.all([
    ...Object.values(queues).map(q => q.close()),
    ...Object.values(queueEvents).map(e => e.close()),
    redis.quit(),
  ]);
  console.log('[BullMQ] All queues and connections closed');
}

process.on('SIGTERM', closeQueues);
process.on('SIGINT', closeQueues);