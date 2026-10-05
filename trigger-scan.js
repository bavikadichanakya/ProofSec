const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const inv = await prisma.investigation.create({
    data: {
      status: "QUEUED",
      repository: {
        connectOrCreate: {
          where: { url: "https://github.com/bavikadichanakya/ProofSec" },
          create: {
            url: "https://github.com/bavikadichanakya/ProofSec",
            name: "ProofSec",
            owner: "bavikadichanakya",
            defaultBranch: "main",
            organizationId: "14833c84-180b-426b-a2eb-edeb65c401eb" // Dummy org
          }
        }
      },
      branch: {
        connectOrCreate: {
          where: { name_repositoryId: { name: "main", repositoryId: "d197607a-4ab0-4965-b7ad-e0d4cf02ee7f" } },
          create: {
            name: "main",
            repositoryId: "d197607a-4ab0-4965-b7ad-e0d4cf02ee7f"
          }
        }
      },
      commit: {
        connectOrCreate: {
          where: { sha_repositoryId: { sha: "HEAD", repositoryId: "d197607a-4ab0-4965-b7ad-e0d4cf02ee7f" } },
          create: {
            sha: "HEAD",
            message: "Trigger scan",
            repositoryId: "d197607a-4ab0-4965-b7ad-e0d4cf02ee7f",
            authorName: "Test"
          }
        }
      }
    }
  });

  await prisma.jobQueue.create({
    data: {
      type: "investigation.run",
      payload: JSON.stringify({ investigationId: inv.id }),
      status: "PENDING"
    }
  });

  console.log("Triggered scan for investigation", inv.id);
}

main().catch(console.error).finally(() => prisma.$disconnect());
