require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    }
  }
});

async function main() {
  const id = '39171029-8029-45e4-9155-24f40fa5b74f';
  try {
    const investigation = await prisma.investigation.findUnique({
      where: { id },
      include: {
        repository: true,
        branch: true,
        commit: true,
        scanQueue: {
          include: {
            pipelines: {
              include: {
                stages: {
                  orderBy: { order: "asc" },
                },
              },
            },
          },
        },
        scans: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            occurrences: {
              include: {
                finding: {
                  include: {
                    cwe: true,
                    analysis: true,
                  },
                },
                evidence: true,
              },
            },
            configuration: true,
          },
        },
      },
    });
    console.log("Investigation:", investigation ? investigation.id : null);
  } catch (e) {
    console.error("Prisma error:", e);
  } finally {
    await prisma.$disconnect();
  }
}
main();
