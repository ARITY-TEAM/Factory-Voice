import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  ROOT,
  hasVenv,
  isWindows,
  pnpmInvocation,
  pythonPath,
} from "./lib.mjs";

if (!existsSync(join(ROOT, ".env")) || !hasVenv()) {
  process.stderr.write(
    "\nProject is not set up yet. Run `pnpm setup` first.\n\n",
  );
  process.exit(1);
}

const children = [];
let shuttingDown = false;

function killTree(child) {
  if (!child || child.killed) return;
  if (isWindows) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) killTree(child);
  setTimeout(() => process.exit(code), 200);
}

function start(label, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: options.shell ?? false,
    env: process.env,
  });
  children.push(child);
  child.on("error", (error) => {
    process.stderr.write(`[${label}] failed to start: ${error.message}\n`);
    shutdown(1);
  });
  child.on("exit", (code) => {
    if (!shuttingDown) {
      process.stderr.write(`\n[${label}] stopped (exit code ${code}).\n`);
      shutdown(code ?? 1);
    }
  });
  return child;
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

process.stdout.write(
  [
    "",
    "Factory Voice is starting...",
    "",
    "  Website:  http://localhost:5173",
    "  Staff:    http://localhost:5174",
    "  API:      http://localhost:8000",
    "",
    "Press Ctrl+C to stop all servers.",
    "",
  ].join("\n"),
);

start("api", pythonPath(), [
  "apps/api/manage.py",
  "runserver",
  "127.0.0.1:8000",
]);
const web = pnpmInvocation(["--filter", "@hear-me/web", "dev"]);
start("web", web.command, web.args);
const dashboard = pnpmInvocation([
  "--filter",
  "@hear-me/web",
  "dev:dashboard",
]);
start("staff dashboard", dashboard.command, dashboard.args);
