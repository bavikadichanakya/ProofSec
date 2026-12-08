import { NextResponse } from "next/server";
import { verifySignature } from "@/lib/github/signatures";
import { prisma } from "@/lib/prisma";



export async function POST(request: Request) {
  // 1. Verify Signature
  const signature = request.headers.get("x-hub-signature-256");
  const rawBody = await request.text();
  
  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = request.headers.get("x-github-event");
  const payload = JSON.parse(rawBody);

  console.log(`[GitHub Webhook] Received event: ${event}`);

  try {
    // 2. Handle specific events
    switch (event) {
      case "installation":
        await handleInstallationEvent(payload);
        break;
      
      case "installation_repositories":
        await handleInstallationRepositoriesEvent(payload);
        break;

      case "push":
        await handlePushEvent(payload);
        break;

      case "pull_request":
        // Phase 3 PR support
        break;

      default:
        console.log(`[GitHub Webhook] Unhandled event type: ${event}`);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/webhooks/github",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "webhook_handler"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}

async function handleInstallationEvent(payload: any) {
  const { action, installation, repositories } = payload;
  
  if (action === "created") {
    console.log(`[Webhook] App installed by ${installation.account.login} (ID: ${installation.id})`);
    
    // In a full enterprise system, we would map the installation.account.id to our Organization here.
    // For now, we sync the repositories directly if they are provided in the payload.
    if (repositories && repositories.length > 0) {
      await syncRepositories(installation.id, installation.account.login, repositories);
    }
  } else if (action === "deleted") {
    console.log(`[Webhook] App uninstalled by ${installation.account.login}`);
    // Handle cleanup or mark repos as ARCHIVED/ERROR
  }
}

async function handleInstallationRepositoriesEvent(payload: any) {
  const { action, installation, repositories_added, repositories_removed } = payload;
  
  if (repositories_added && repositories_added.length > 0) {
    console.log(`[Webhook] Repositories added to installation ${installation.id}`);
    await syncRepositories(installation.id, installation.account.login, repositories_added);
  }

  if (repositories_removed && repositories_removed.length > 0) {
    console.log(`[Webhook] Repositories removed from installation ${installation.id}`);
    // Handle removal
  }
}

async function syncRepositories(installationId: number, owner: string, repositories: any[]) {
  // Get the first organization for simplicity in this demo.
  // In production, we'd lookup the Org associated with the user who triggered the install.
  const org = await prisma.organization.findFirst();
  if (!org) {
    console.warn("[Webhook] No organization found to sync repositories to.");
    return;
  }

  // Create a default project if none exists
  let project = await prisma.project.findFirst({ where: { organizationId: org.id }});
  if (!project) {
    project = await prisma.project.create({
      data: {
        name: "Default Project",
        organizationId: org.id,
      }
    });
  }

  // Upsert all repos
  for (const repo of repositories) {
    await prisma.repository.upsert({
      where: {
        // We don't have a unique constraint on githubRepoId yet, so we use a composite or findFirst
        id: repo.node_id // Assuming we use node_id as a fallback or query by owner/name
      },
      update: {
        status: "CONNECTED",
        installationId: installationId.toString()
      },
      create: {
        organizationId: org.id,
        projectId: project.id,
        githubRepoId: repo.node_id || repo.id.toString(),
        name: repo.name,
        owner: owner,
        isPrivate: repo.private,
        provider: "github",
        installationId: installationId.toString(),
        defaultBranch: repo.default_branch || "main",
        status: "CONNECTED"
      }
    }).catch(async (e) => {
      // Fallback if upsert fails due to missing ID constraint
      const existing = await prisma.repository.findFirst({
        where: { owner: owner, name: repo.name }
      });
      
      if (existing) {
        await prisma.repository.update({
          where: { id: existing.id },
          data: { status: "CONNECTED", installationId: installationId.toString() }
        });
      } else {
        await prisma.repository.create({
          data: {
            organizationId: org.id,
            projectId: project!.id,
            githubRepoId: repo.id.toString(),
            name: repo.name,
            owner: owner,
            isPrivate: repo.private,
            provider: "github",
            installationId: installationId.toString(),
            status: "CONNECTED"
          }
        });
      }
    });
  }
}

async function handlePushEvent(payload: any) {
  const repo = payload.repository;
  const branch = payload.ref.replace("refs/heads/", "");
  const commit = payload.head_commit;

  console.log(`[Webhook] Push detected on ${repo.full_name} branch ${branch}`);
  
  if (!commit) return; // Sometimes pushes don't have head_commits (e.g. branch deletion)

  // Find the repository in our DB
  const dbRepo = await prisma.repository.findFirst({
    where: { owner: repo.owner.login, name: repo.name }
  });

  if (!dbRepo) {
    console.warn(`[Webhook] Push event for unknown repo: ${repo.full_name}`);
    return;
  }

  // Ensure branch exists in DB
  let dbBranch = await prisma.branch.findFirst({
    where: { repositoryId: dbRepo.id, name: branch }
  });

  if (!dbBranch) {
    dbBranch = await prisma.branch.create({
      data: {
        repositoryId: dbRepo.id,
        name: branch
      }
    });
  }

  // Create the Commit snapshot in DB
  const dbCommit = await prisma.commit.create({
    data: {
      branchId: dbBranch.id,
      sha: commit.id,
      author: commit.author.email || commit.author.name,
      message: commit.message,
      url: commit.url
    }
  });

  // Here is where we would automatically trigger the Pipeline (Milestone 5)
  console.log(`[Webhook] Successfully snapshotted commit ${commit.id}. Ready to queue scan.`);
}
