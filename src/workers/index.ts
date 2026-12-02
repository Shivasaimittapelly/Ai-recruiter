// Workers Index - Export all background job workers
export { resumeParsingWorker } from './resume-parsing.worker';
export { embeddingGenerationWorker } from './embedding-generation.worker';
export { jdAnalysisWorker } from './jd-analysis.worker';
export { aiMatchingWorker } from './ai-matching.worker';
export { resumeTailoringWorker } from './resume-tailoring.worker';
export { atsCheckWorker } from './ats-check.worker';

// Worker startup function
import { resumeParsingWorker } from './resume-parsing.worker';
import { embeddingGenerationWorker } from './embedding-generation.worker';
import { jdAnalysisWorker } from './jd-analysis.worker';
import { aiMatchingWorker } from './ai-matching.worker';
import { resumeTailoringWorker } from './resume-tailoring.worker';
import { atsCheckWorker } from './ats-check.worker';
import { closeQueues } from '../lib/queue';

const workers = [
  resumeParsingWorker,
  embeddingGenerationWorker,
  jdAnalysisWorker,
  aiMatchingWorker,
  resumeTailoringWorker,
  atsCheckWorker,
];

export async function startWorkers() {
  console.log('[Workers] Starting all background workers...');

  // Workers are already started when imported (BullMQ Worker constructor starts them)
  // This function exists for explicit control and graceful shutdown

  // Set up global error handlers
  workers.forEach((worker, index) => {
    worker.on('error', (err) => {
      console.error(`[Workers] Worker ${index} error:`, err);
    });
  });

  console.log('[Workers] All workers started successfully');
  console.log('[Workers] Active workers:', workers.map(w => w.name).join(', '));
}

export async function stopWorkers() {
  console.log('[Workers] Stopping all workers...');

  await Promise.all(workers.map(w => w.close()));
  await closeQueues();

  console.log('[Workers] All workers stopped');
}

// Handle process signals for graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[Workers] SIGTERM received, shutting down...');
  await stopWorkers();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[Workers] SIGINT received, shutting down...');
  await stopWorkers();
  process.exit(0);
});

// Auto-start if run directly
if (require.main === module) {
  startWorkers().catch(console.error);
}