// Embedding Generation Worker - Generates vector embeddings for semantic search
import { Worker, Job } from 'bullmq';
import { prisma } from '../lib/db';
import { QUEUE_NAMES, EmbeddingGenerationJobData, redis } from '../lib/queue';
import { createAuditLog } from '../lib/auth';
import { OpenAI } from 'openai';

// ============================================
// OPENAI CLIENT
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const EMBEDDING_MODEL = 'text-embedding-3-large';
const EMBEDDING_DIMENSIONS = 3072; // text-embedding-3-large dimensions
const MAX_TOKENS_PER_REQUEST = 8000; // Safe margin below 8191 limit

// ============================================
// TEXT CHUNKING FOR LONG DOCUMENTS
// ============================================

function chunkText(text: string, maxTokens: number = MAX_TOKENS_PER_REQUEST): string[] {
  // Rough token estimation: ~4 chars per token
  const maxChars = maxTokens * 4;

  if (text.length <= maxChars) {
    return [text];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);

    // Try to break at paragraph or sentence boundary
    if (end < text.length) {
      const lastParagraph = text.lastIndexOf('\n\n', end);
      const lastSentence = text.lastIndexOf('. ', end);
      const breakPoint = Math.max(lastParagraph, lastSentence);

      if (breakPoint > start + maxChars * 0.5) {
        end = breakPoint + 1;
      }
    }

    chunks.push(text.slice(start, end).trim());
    start = end;
  }

  return chunks.filter(c => c.length > 0);
}

// ============================================
// EMBEDDING GENERATION
// ============================================

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
    dimensions: EMBEDDING_DIMENSIONS,
    encoding_format: 'float',
  });

  return response.data[0].embedding;
}

async function generateEmbeddingsForChunks(chunks: string[]): Promise<number[][]> {
  // Process in batches to avoid rate limits
  const batchSize = 20;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
      dimensions: EMBEDDING_DIMENSIONS,
      encoding_format: 'float',
    });

    allEmbeddings.push(...response.data.map(d => d.embedding));

    // Small delay between batches to respect rate limits
    if (i + batchSize < chunks.length) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  return allEmbeddings;
}

// ============================================
// AVERAGE POOLING FOR MULTI-CHUNK EMBEDDINGS
// ============================================

function averagePoolEmbeddings(embeddings: number[][]): number[] {
  if (embeddings.length === 1) return embeddings[0];

  const dimensions = embeddings[0].length;
  const averaged = new Array(dimensions).fill(0);

  for (const emb of embeddings) {
    for (let i = 0; i < dimensions; i++) {
      averaged[i] += emb[i];
    }
  }

  return averaged.map(v => v / embeddings.length);
}

// ============================================
// WORKER PROCESSOR
// ============================================

async function processEmbeddingGeneration(job: Job<EmbeddingGenerationJobData>) {
  const { entityType, entityId, companyId, text, model } = job.data;

  console.log(`[EmbeddingGen] Generating embedding for ${entityType} ${entityId}`);

  await job.updateProgress(10);

  // Chunk text if needed
  const chunks = chunkText(text);
  console.log(`[EmbeddingGen] Text split into ${chunks.length} chunk(s)`);

  await job.updateProgress(30);

  // Generate embeddings
  const chunkEmbeddings = await generateEmbeddingsForChunks(chunks);

  await job.updateProgress(70);

  // Average pool if multiple chunks
  const finalEmbedding = averagePoolEmbeddings(chunkEmbeddings);

  // Validate embedding dimensions
  if (finalEmbedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Invalid embedding dimensions: ${finalEmbedding.length} (expected ${EMBEDDING_DIMENSIONS})`);
  }

  await job.updateProgress(85);

  // Store in database using Prisma raw query for vector type
  // Prisma doesn't natively support vector yet, so we use raw SQL
  const vectorLiteral = `[${finalEmbedding.join(',')}]`;

  if (entityType === 'candidate') {
    await prisma.$executeRawUnsafe(
      `UPDATE "Candidate" SET "embedding" = $1::vector WHERE "id" = $2 AND "companyId" = $3`,
      vectorLiteral,
      entityId,
      companyId
    );

    // Also update the resume embeddings if needed
    await prisma.$executeRawUnsafe(
      `UPDATE "Resume" SET "embedding" = $1::vector WHERE "candidateId" = $2 AND "companyId" = $3`,
      vectorLiteral,
      entityId,
      companyId
    );
  } else if (entityType === 'job-description') {
    await prisma.$executeRawUnsafe(
      `UPDATE "JobDescription" SET "embedding" = $1::vector WHERE "id" = $2 AND "companyId" = $3`,
      vectorLiteral,
      entityId,
      companyId
    );
  }

  await job.updateProgress(95);

  // Log token usage for billing/monitoring
  const totalTokens = chunks.reduce((sum, chunk) => sum + Math.ceil(chunk.length / 4), 0);
  await prisma.aIUsageLog.create({
    data: {
      companyId,
      userId: '', // Would need actual user from context
      operation: 'EMBEDDING_GENERATION',
      model: model || EMBEDDING_MODEL,
      inputTokens: totalTokens,
      outputTokens: 0,
      totalTokens,
      estimatedCost: (totalTokens / 1_000_000) * 0.13, // $0.13 per 1M tokens for text-embedding-3-large
      duration: 0,
      status: 'success',
      metadata: {
        entityType,
        entityId,
        chunks: chunks.length,
        dimensions: EMBEDDING_DIMENSIONS,
      },
    },
  });

  // Audit log
  await createAuditLog({
    companyId,
    action: 'SETTINGS_CHANGED',
    entityType: entityType === 'candidate' ? 'Candidate' : 'JobDescription',
    entityId,
    newValues: {
      model: model || EMBEDDING_MODEL,
      dimensions: EMBEDDING_DIMENSIONS,
      chunks: chunks.length,
      tokens: totalTokens,
    },
  });

  await job.updateProgress(100);

  return {
    success: true,
    entityType,
    entityId,
    dimensions: EMBEDDING_DIMENSIONS,
    chunks: chunks.length,
    tokensUsed: totalTokens,
  };
}

// ============================================
// CREATE AND EXPORT WORKER
// ============================================

export const embeddingGenerationWorker = new Worker<EmbeddingGenerationJobData>(
  QUEUE_NAMES.EMBEDDING_GENERATION,
  processEmbeddingGeneration,
  {
    connection: redis,
    concurrency: 2, // Lower concurrency due to API rate limits
    limiter: {
      max: 50,
      duration: 60000, // 50 requests per minute
    },
  }
);

// Event handlers
embeddingGenerationWorker.on('completed', (job) => {
  console.log(`[EmbeddingGen] Job ${job.id} completed for ${job.data.entityType} ${job.data.entityId}`);
});

embeddingGenerationWorker.on('failed', (job, err) => {
  console.error(`[EmbeddingGen] Job ${job?.id} failed:`, err);
});

embeddingGenerationWorker.on('error', (err) => {
  console.error('[EmbeddingGen] Worker error:', err);
});

console.log('[EmbeddingGen] Worker started');