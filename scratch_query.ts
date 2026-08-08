import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany().catch((e: any) => e.message);
  console.log('Users:', users);
  const members = await prisma.organizationMember.findMany().catch((e: any) => e.message);
  console.log('Members:', members);
}
main().finally(() => prisma.$disconnect());
