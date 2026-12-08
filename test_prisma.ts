import { prisma } from './src/lib/prisma';

async function main() {
  console.log("Testing connection...");
  const orgs = await prisma.organization.findMany().catch((e: any) => e);
  console.log("Organizations:", orgs);
}
main().finally(() => prisma.$disconnect());
