import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { config } from "./config.js";
import { store } from "./store.js";
import { requireAdmin } from "./auth.js";
import ussdRouter from "./routes/ussd.js";
import smsRouter from "./routes/sms.js";
import casesRouter from "./routes/cases.js";
import adminRouter from "./routes/admin.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.join(__dirname, "..", "web");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowAll = config.corsOrigins.includes("*");
  const allowed =
    origin && (allowAll || config.corsOrigins.includes(origin));

  if (allowed) {
    res.setHeader("Access-Control-Allow-Origin", allowAll ? "*" : origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, ngrok-skip-browser-warning",
  );
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "16kb" }));

app.use("/ussd", ussdRouter);
app.use("/sms", smsRouter);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    dryRun: config.dryRun,
    serviceCode: config.serviceCode,
    cases: store.all().length,
  });
});

app.use("/api/admin", adminRouter);
app.use("/api/cases", requireAdmin, casesRouter);

app.use(express.static(webRoot, { extensions: ["html"] }));

app.use((req, res) => {
  res.status(404).json({ error: "not_found" });
});

app.use((error, req, res, next) => {
  console.error("[error]", error.message);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "server_error" });
});

store.init();
setInterval(() => store.applySla(), 60_000).unref();

app.listen(config.port, () => {
  console.log(`\nSemuge USSD demo running at http://localhost:${config.port}`);
  console.log(`Service code: ${config.serviceCode}`);
  console.log(`Data file: ${path.resolve(process.cwd(), config.dataFile)}\n`);

  if (config.dryRun) {
    console.log("[at] No AT credentials. SMS replies are logged, not sent.");
  }
  if (config.adminPasswordIsDefault) {
    console.warn('[auth] ADMIN_PASSWORD is the default "demo-admin". Change it before exposing the server.');
  }
  if (config.tokenSecretIsDefault) {
    console.warn("[auth] ADMIN_TOKEN_SECRET is a development default. Set a random value in .env.");
  }
  if (config.phoneSecretIsDefault) {
    console.warn("[privacy] PHONE_HMAC_SECRET is a development default. Set a random value in .env.");
  }

  console.log("\nAdmin login for the dashboard:");
  console.log(`  POST /api/admin/login  { "password": "${config.adminPassword}" }\n`);
});
