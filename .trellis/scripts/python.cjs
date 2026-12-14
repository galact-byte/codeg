/* global require, module, __dirname, process, console */
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS entry point for Node 18 projects. */
const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");

// Probe without consuming hook input. A script failure must never trigger a retry.
function run(args) {
  const py3 = "python" + "3";
  const candidates =
    process.platform === "win32"
      ? [["python"], ["py", "-3"], [py3]]
      : [[py3], ["python"]];
  for (const [exe, ...prefix] of candidates) {
    const probe = spawnSync(
      exe,
      [...prefix, "-c", "import sys;sys.exit(sys.version_info < (3,9))"],
      { stdio: "ignore", timeout: 3000, windowsHide: true },
    );
    if (probe.status !== 0) continue;
    const result = spawnSync(exe, [...prefix, "-X", "utf8", ...args], {
      stdio: "inherit",
      windowsHide: true,
    });
    if (result.error) console.error(result.error.message);
    process.exitCode = result.status ?? 1;
    return;
  }
  console.error("Trellis requires Python >= 3.9 on PATH");
  process.exitCode = 1;
}

if (require.main === module) run(process.argv.slice(2));
else module.exports = (hook) => run([resolve(__dirname, "../..", hook)]);
