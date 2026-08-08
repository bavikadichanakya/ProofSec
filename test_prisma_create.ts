import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

async function run() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });
  try {
    const sessionUserId = 'c8e94523-a885-4eac-a02d-de10cf0c84b5';
    const newOrg = await prisma.organization.create({
      data: {
        name: "Personal Organization",
        slug: `personal-${sessionUserId}-${Date.now()}`
      }
    });
    console.log("Created org", newOrg.id);

    const member = await prisma.organizationMember.create({
      data: {
        userId: sessionUserId,
        organizationId: newOrg.id,
        role: "OWNER"
      },
      include: { organization: true }
    });
    console.log("Created member", member.id);
  } catch(e) {
    console.error("Prisma error:", e.message);
  } finally {
    await prisma.$disconnect();
    pool.end();
  }
}
run();
