import { IJobQueue, Job } from '../queue/types';
import { getLoggerWithCorrelation } from '../logger';
import { randomUUID } from 'crypto';

export type JobHandler<T = any> = (job: Job<T>, heartbeat: () => Promise<void>) => Promise<void>;

export interface WorkerOptions {
  queue: IJobQueue;
  types: string[];
  concurrency?: number;
  pollIntervalMs?: number;
  heartbeatIntervalMs?: number;
  orphanRecoveryIntervalMs?: number;
  orphanTimeoutMs?: number;
}

export class JobWorker {
  public readonly workerId: string;
  private queue: IJobQueue;
  private types: string[];
  private concurrency: number;
  private pollIntervalMs: number;
  private heartbeatIntervalMs: number;
  private orphanRecoveryIntervalMs: number;
  private orphanTimeoutMs: number;
  
  private isRunning: boolean = false;
  private handlers: Map<string, JobHandler> = new Map();
  private activeJobs: Set<string> = new Set();
  
  private logger = getLoggerWithCorrelation('system-worker');

  constructor(options: WorkerOptions) {
    this.workerId = `worker-${randomUUID()}`;
    this.queue = options.queue;
    this.types = options.types;
    this.concurrency = options.concurrency || 1;
    this.pollIntervalMs = options.pollIntervalMs || 5000;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs || 15000;
    this.orphanRecoveryIntervalMs = options.orphanRecoveryIntervalMs || 60000;
    this.orphanTimeoutMs = options.orphanTimeoutMs || 30000; // 30s without heartbeat = dead
  }

  registerHandler<T>(type: string, handler: JobHandler<T>) {
    this.handlers.set(type, handler);
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;
    
    this.logger.info(`Worker ${this.workerId} started`, { workerId: this.workerId, types: this.types });

    // Setup graceful shutdown
    process.on('SIGTERM', () => this.stop());
    process.on('SIGINT', () => this.stop());

    // Start background tasks
    this.runPollLoop();
    this.runOrphanRecoveryLoop();
  }

  async stop() {
    this.logger.info(`Worker ${this.workerId} shutting down...`);
    this.isRunning = false;
    
    // Wait for active jobs to finish or timeout
    let waitCount = 0;
    while (this.activeJobs.size > 0 && waitCount < 30) { // wait up to 30 seconds
      await new Promise(r => setTimeout(r, 1000));
      waitCount++;
    }
    
    this.logger.info(`Worker ${this.workerId} stopped`);
    process.exit(0);
  }

  private async runPollLoop() {
    while (this.isRunning) {
      try {
        if (this.activeJobs.size < this.concurrency) {
          const limit = this.concurrency - this.activeJobs.size;
          const claimedJobs = await this.queue.claim(this.types, this.workerId, limit);
          
          for (const job of claimedJobs) {
            this.processJob(job);
          }
          
          if (claimedJobs.length > 0) {
            // Immediately poll again if we found work
            continue;
          }
        }
      } catch (error) {
        this.logger.error('Error polling for jobs', error);
      }
      
      // Wait before next poll if queue was empty or we are at capacity
      await new Promise(r => setTimeout(r, this.pollIntervalMs));
    }
  }

  private async processJob(job: Job) {
    this.activeJobs.add(job.id);
    const handler = this.handlers.get(job.type);
    
    const jobLogger = getLoggerWithCorrelation(job.correlationId || job.id, { jobId: job.id, workerId: this.workerId });
    
    // Setup heartbeat interval
    const heartbeatTimer = setInterval(async () => {
      try {
        await this.queue.heartbeat(job.id, this.workerId);
      } catch (e) {
        jobLogger.error('Failed to send heartbeat', e);
      }
    }, this.heartbeatIntervalMs);

    try {
      jobLogger.info(`Processing job ${job.type}`);
      
      if (!handler) {
        throw new Error(`No handler registered for job type ${job.type}`);
      }

      // We pass a manual heartbeat function to the handler just in case they have a long blocking CPU task 
      // where the setInterval event loop gets blocked.
      const manualHeartbeat = async () => {
        await this.queue.heartbeat(job.id, this.workerId);
      };

      await handler(job, manualHeartbeat);
      
      await this.queue.complete(job.id, this.workerId);
      jobLogger.info(`Job completed successfully`);
      
    } catch (error: any) {
      jobLogger.error(`Job execution failed`, error);
      await this.queue.fail(job.id, this.workerId, error);
    } finally {
      clearInterval(heartbeatTimer);
      this.activeJobs.delete(job.id);
    }
  }

  private async runOrphanRecoveryLoop() {
    while (this.isRunning) {
      try {
        await this.queue.recoverOrphans(this.orphanTimeoutMs);
      } catch (error) {
        this.logger.error('Error recovering orphan jobs', error);
      }
      await new Promise(r => setTimeout(r, this.orphanRecoveryIntervalMs));
    }
  }
}
