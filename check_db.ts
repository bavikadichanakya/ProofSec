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
  
  const orgs = await prisma.organization.findMany();
  console.log("Orgs:", orgs);
  
  const members = await prisma.organizationMember.findMany();
  console.log("Members:", members);

  pool.end();
}
run();
