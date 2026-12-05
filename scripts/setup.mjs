import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { ROOT, hasVenv, log, manage, pnpm, pythonPath, run } from "./lib.mjs";

const envPath = join(ROOT, ".env");
const envExample = join(ROOT, ".env.example");

function ensureEnv() {
  if (existsSync(envPath)) {
    log(".env already exists, keeping it.");
    return;
  }
  log("Creating .env with random development secrets.");
  const template = readFileSync(envExample, "utf8");
  const filled = template
    .replace(
      /^DJANGO_SECRET_KEY=.*$/m,
      `DJANGO_SECRET_KEY=${randomBytes(32).toString("hex")}`,
    )
    .replace(
      /^PHONE_HMAC_SECRET=.*$/m,
      `PHONE_HMAC_SECRET=${randomBytes(32).toString("hex")}`,
    );
  writeFileSync(envPath, filled);
}

async function ensureVenv() {
  if (hasVenv()) {
    log(".venv already exists.");
    return;
  }
  log("Creating Python virtual environment (.venv).");
  await run(pythonPath(), ["-m", "venv", ".venv"]);
}

async function main() {
  log("Setting up Factory Voice (HEAR ME).");
  ensureEnv();
  await ensureVenv();

  log("Installing backend dependencies.");
  await run(pythonPath(), [
    "-m",
    "pip",
    "install",
    "--upgrade",
    "pip",
    "--quiet",
  ]);
  await run(pythonPath(), [
    "-m",
    "pip",
    "install",
    "-r",
    "apps/api/requirements.txt",
  ]);

  log("Installing frontend dependencies.");
  await pnpm(["install"]);

  log("Applying database migrations.");
  await manage(["migrate"]);

  log("Loading synthetic demo directory data.");
  try {
    await manage(["loaddata", "fixtures/resources.demo.json"]);
  } catch {
    log("Demo directory data was already loaded or could not be applied; continuing.");
  }

  log("Creating local staff login without sample cases.");
  await manage(["seed_demo", "--no-samples"]);

  process.stdout.write(
    [
      "",
      "Setup complete.",
      "",
      "Start everything with:  pnpm start",
      "Public website:         http://localhost:5173",
      "Staff dashboard:        http://localhost:5174",
      "",
      "Local demo staff login:",
      "  username: staff",
      "  password: factoryvoice",
      "",
    ].join("\n"),
  );
}

main().catch((error) => {
  process.stderr.write(`\nSetup failed: ${error.message}\n`);
  process.exit(1);
});
