/* global require, module, __dirname, process, console */
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS entry point for Node 18 projects. */
const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");

// On Windows a second interpreter startup can exhaust Pi's entire context budget.
// Signal readiness on a private pipe before running user code: a nonzero script
// exit must never trigger a fallback, and stdin belongs to the hook.
const windowsScript = `
import sys, os
if sys.version_info < (3, 9): sys.exit(1)
os.write(3, b'1')
os.close(3)
sys.argv.pop(0)
if not getattr(sys.flags, 'safe_path', False):
    sys.path[0] = os.path.dirname(os.path.abspath(sys.argv[0]))
import runpy
runpy.run_path(sys.argv[0], run_name='__main__')
`;

function run(args) {
  const py3 = "python" + "3";
  const candidates =
    process.platform === "win32"
      ? [["python"], ["py", "-3"], [py3]]
      : [[py3], ["python"]];
  for (const [exe, ...prefix] of candidates) {
    if (
      exe === "python" &&
      process.platform === "win32" &&
      args[0]?.endsWith(".py")
    ) {
      const result = spawnSync(
        exe,
        ["-X", "utf8", "-c", windowsScript, ...args],
        {
          stdio: ["inherit", "inherit", "inherit", "pipe"],
          windowsHide: true,
        },
      );
      if (!result.output?.[3]?.length) continue;
      process.exitCode = result.status ?? 1;
      return;
    }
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
