import 'dotenv/config';
import { JobWorker } from './JobWorker';
import { jobQueue } from '../queue/providers/PrismaQueueProvider';
import { handleInvestigationJob } from './handlers/investigationHandler';
import { getLoggerWithCorrelation } from '../logger';

const logger = getLoggerWithCorrelation('system-runner');

async function main() {
  logger.info('Starting Background Worker process...');
  
  const worker = new JobWorker({
    queue: jobQueue,
    types: ['investigation.run'],
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || '2', 10),
  });

  worker.registerHandler('investigation.run', handleInvestigationJob);

  await worker.start();
  
  logger.info('Worker is running and polling for jobs.');
}

main().catch(err => {
  logger.error('Worker process failed', err);
  process.exit(1);
});
