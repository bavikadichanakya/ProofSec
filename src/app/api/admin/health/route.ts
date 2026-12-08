import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth/server';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  // Assuming you have an admin check here, for now we will just require auth
  // In production, we'd enforce auth.user.role === 'ADMIN'

  try {
    const startDb = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatency = Date.now() - startDb;

    const [
      queuedJobs,
      runningJobs,
      failedJobs,
      completedJobs,
      activeWorkers
    ] = await Promise.all([
      prisma.jobQueue.count({ where: { status: 'QUEUED' } }),
      prisma.jobQueue.count({ where: { status: 'RUNNING' } }),
      prisma.jobQueue.count({ where: { status: 'FAILED' } }),
      prisma.jobQueue.count({ where: { status: 'COMPLETED' } }),
      prisma.jobQueue.groupBy({
        by: ['workerId'],
        where: {
          workerId: { not: null },
          heartbeatAt: { gte: new Date(Date.now() - 60000) } // workers active in the last 60s
        }
      })
    ]);

    return NextResponse.json({
      status: 'healthy',
      dbLatencyMs: dbLatency,
      queue: {
        queued: queuedJobs,
        running: runningJobs,
        failed: failedJobs,
        completed: completedJobs
      },
      workers: {
        active: activeWorkers.length,
        workerIds: activeWorkers.map(w => w.workerId)
      },
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    return NextResponse.json({
      status: 'unhealthy',
      error: error.message
    }, { status: 500 });
  }
}
