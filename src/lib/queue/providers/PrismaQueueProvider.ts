import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { IJobQueue, Job, JobStatus, EnqueueOptions } from '../types';
import { getLoggerWithCorrelation } from '@/lib/logger';

const queueLogger = getLoggerWithCorrelation('system-queue', { component: 'PrismaQueueProvider' });

export class PrismaQueueProvider implements IJobQueue {
  
  async enqueue<T>(type: string, payload: T, options?: EnqueueOptions): Promise<Job<T>> {
    const job = await prisma.jobQueue.create({
      data: {
        type,
        payload: payload as any,
        correlationId: options?.correlationId || null,
        priority: options?.priority || 0,
        maxAttempts: options?.maxAttempts || 3,
        scheduledAt: options?.scheduledAt || new Date(),
        status: 'QUEUED',
      }
    });
    
    queueLogger.info(`Job enqueued: ${type}`, { jobId: job.id, correlationId: job.correlationId });
    return job as unknown as Job<T>;
  }

  async claim(types: string[], workerId: string, limit: number = 1): Promise<Job[]> {
    const job = await prisma.jobQueue.findFirst({
      where: {
        status: { in: ['QUEUED', 'RETRYING'] },
        type: { in: types },
        scheduledAt: { lte: new Date() },
        OR: [
          { retryAfter: null },
          { retryAfter: { lte: new Date() } }
        ]
      },
      orderBy: [
        { priority: 'desc' },
        { scheduledAt: 'asc' }
      ]
    });

    if (!job) return [];

    const updateResult = await prisma.jobQueue.updateMany({
      where: { id: job.id, status: job.status },
      data: {
        status: 'CLAIMED',
        claimedAt: new Date(),
        heartbeatAt: new Date(),
        workerId,
        attempts: { increment: 1 },
        updatedAt: new Date()
      }
    });

    if (updateResult.count === 0) return [];

    const claimed = await prisma.jobQueue.findUnique({ where: { id: job.id } });
    if (!claimed) return [];

    queueLogger.info(`Job claimed: ${claimed.type}`, { jobId: claimed.id, workerId, correlationId: claimed.correlationId });
    return [claimed as unknown as Job];
  }

  async heartbeat(jobId: string, workerId: string): Promise<void> {
    await prisma.jobQueue.updateMany({
      where: { id: jobId, workerId, status: 'RUNNING' }, // Worker should set it to RUNNING after claiming
      data: { heartbeatAt: new Date() }
    });
  }

  async complete(jobId: string, workerId: string): Promise<void> {
    const job = await prisma.jobQueue.updateMany({
      where: { id: jobId, workerId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      }
    });
    queueLogger.info(`Job completed`, { jobId, workerId });
  }

  async fail(jobId: string, workerId: string, error: Error): Promise<void> {
    const job = await prisma.jobQueue.findUnique({ where: { id: jobId } });
    if (!job) return;

    const isPermanent = job.attempts >= job.maxAttempts;
    const nextStatus: JobStatus = isPermanent ? 'FAILED' : 'RETRYING';
    
    // Exponential backoff: base 10 seconds, multiplied by 2^attempts
    const backoffMs = isPermanent ? 0 : 10000 * Math.pow(2, job.attempts - 1);
    const retryAfter = isPermanent ? null : new Date(Date.now() + backoffMs);

    await prisma.jobQueue.update({
      where: { id: jobId },
      data: {
        status: nextStatus,
        failedAt: isPermanent ? new Date() : null,
        lastError: error.message,
        retryAfter,
      }
    });

    if (isPermanent) {
      queueLogger.error(`Job failed permanently`, error, { jobId, workerId, attempts: job.attempts });
    } else {
      queueLogger.warn(`Job failed, will retry`, { jobId, workerId, attempts: job.attempts, retryAfter });
    }
  }

  async cancel(jobId: string): Promise<void> {
    await prisma.jobQueue.update({
      where: { id: jobId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      }
    });
    queueLogger.info(`Job cancelled`, { jobId });
  }

  async recoverOrphans(timeoutMs: number): Promise<number> {
    const cutoff = new Date(Date.now() - timeoutMs);
    
    const result = await prisma.jobQueue.updateMany({
      where: {
        status: { in: ['CLAIMED', 'RUNNING'] },
        heartbeatAt: { lt: cutoff }
      },
      data: {
        status: 'RETRYING',
        workerId: null,
        // Optional: you could increment attempts here if you want to penalize a worker crash
      }
    });

    if (result.count > 0) {
      queueLogger.warn(`Recovered ${result.count} orphaned jobs`, { count: result.count, timeoutMs });
    }
    
    return result.count;
  }
}

// Export a singleton instance
export const jobQueue = new PrismaQueueProvider();
