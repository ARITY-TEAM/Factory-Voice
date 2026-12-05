import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const isWindows = process.platform === "win32";

const VENV_WIN = join(ROOT, ".venv", "Scripts", "python.exe");
const VENV_POSIX = join(ROOT, ".venv", "bin", "python");

export function hasVenv() {
  return existsSync(isWindows ? VENV_WIN : VENV_POSIX);
}

export function pythonPath() {
  const venv = isWindows ? VENV_WIN : VENV_POSIX;
  return existsSync(venv) ? venv : isWindows ? "python" : "python3";
}

export function log(message) {
  process.stdout.write(`\n> ${message}\n`);
}

export function run(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: ROOT,
      stdio: "inherit",
      shell: options.shell ?? false,
      env: { ...process.env, ...options.env },
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
      }
    });
  });
}

export function pnpmInvocation(args = []) {
  if (isWindows) {
    return {
      command: process.env.ComSpec || "cmd.exe",
      args: ["/d", "/s", "/c", "pnpm", ...args],
    };
  }
  return { command: "pnpm", args };
}

export function pnpm(args = []) {
  const invocation = pnpmInvocation(args);
  return run(invocation.command, invocation.args);
}

export function manage(args = []) {
  return run(pythonPath(), ["apps/api/manage.py", ...args]);
}
