export type JobStatus = 
  | 'QUEUED' 
  | 'CLAIMED' 
  | 'RUNNING' 
  | 'COMPLETED' 
  | 'RETRYING' 
  | 'FAILED' 
  | 'CANCELLED';

export interface Job<T = any> {
  id: string;
  correlationId: string | null;
  type: string;
  status: JobStatus;
  priority: number;
  payload: T;
  attempts: number;
  maxAttempts: number;
  scheduledAt: Date;
  claimedAt: Date | null;
  heartbeatAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  cancelledAt: Date | null;
  lastError: string | null;
  workerId: string | null;
  retryAfter: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EnqueueOptions {
  correlationId?: string;
  priority?: number;
  maxAttempts?: number;
  scheduledAt?: Date;
}

export interface IJobQueue {
  enqueue<T>(type: string, payload: T, options?: EnqueueOptions): Promise<Job<T>>;
  claim(types: string[], workerId: string, limit?: number): Promise<Job[]>;
  heartbeat(jobId: string, workerId: string): Promise<void>;
  complete(jobId: string, workerId: string): Promise<void>;
  fail(jobId: string, workerId: string, error: Error): Promise<void>;
  cancel(jobId: string): Promise<void>;
  recoverOrphans(timeoutMs: number): Promise<number>;
}

export type JobHandler<T = any> = (job: Job<T>, heartbeat: () => Promise<void>) => Promise<void>;
