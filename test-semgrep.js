const { execFile } = require("child_process");
const { promisify } = require("util");
const execFileAsync = promisify(execFile);

async function main() {
  try {
    const { stdout, stderr } = await execFileAsync("semgrep", [
      "scan",
      "--config", "semgrep.yml",
      "--json",
      "src/app"
    ]);
    console.log("STDOUT JSON?", stdout.startsWith('{'));
    console.log("STDOUT preview:", stdout.slice(0, 100));
    console.log("STDERR preview:", stderr.slice(0, 100));
  } catch (e) {
    if (e.stdout) {
      console.log("ERROR STDOUT JSON?", e.stdout.startsWith('{'));
    }
    console.error("Exec failed:", e.message);
  }
}
main();
