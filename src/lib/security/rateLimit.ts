import { prisma } from "@/lib/prisma";

interface RateLimitConfig {
  key: string;
  action: string;
  limit: number;
  windowMs: number;
}

export async function checkRateLimit(config: RateLimitConfig): Promise<boolean> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + config.windowMs);

  try {
    const record = await prisma.rateLimit.findUnique({
      where: {
        key_action: {
          key: config.key,
          action: config.action
        }
      }
    });

    if (!record) {
      // First request
      await prisma.rateLimit.create({
        data: {
          key: config.key,
          action: config.action,
          count: 1,
          windowEnd
        }
      });
      return true;
    }

    // Check if the current window has expired
    if (now > record.windowEnd) {
      // Reset the window
      await prisma.rateLimit.update({
        where: { id: record.id },
        data: {
          count: 1,
          windowEnd
        }
      });
      return true;
    }

    // Window is still active, check limit
    if (record.count >= config.limit) {
      return false; // Rate limit exceeded
    }

    // Increment count
    await prisma.rateLimit.update({
      where: { id: record.id },
      data: {
        count: { increment: 1 }
      }
    });

    return true;
  } catch (error) {
    console.error("Rate limit check failed:", error);
    return false;
  }
}
