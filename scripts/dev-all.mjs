import { spawn } from "child_process";

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

function startProcess(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: "inherit",
    shell: isWin,
    env: process.env,
  });

  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const web = startProcess("web", ["run", "dev"]);
const worker = startProcess("worker", ["run", "worker"]);

function shutdown() {
  web.kill("SIGINT");
  worker.kill("SIGINT");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
