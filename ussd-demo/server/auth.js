import crypto from "node:crypto";
import { config } from "./config.js";

const failedAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function signature(body) {
  return crypto
    .createHmac("sha256", config.tokenSecret)
    .update(body)
    .digest("base64url");
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function checkPassword(password) {
  return safeEqual(password || "", config.adminPassword);
}

export function issueToken() {
  const body = base64url(
    JSON.stringify({ sub: "admin", exp: Date.now() + 8 * 60 * 60 * 1000 }),
  );
  return `${body}.${signature(body)}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return false;
  const [body, sig] = token.split(".");
  if (!safeEqual(sig, signature(body))) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload.sub === "admin" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

export function loginAllowed(ip) {
  const now = Date.now();
  const record = failedAttempts.get(ip) || { count: 0, first: now };
  if (now - record.first > WINDOW_MS) {
    record.count = 0;
    record.first = now;
  }
  return record.count < MAX_ATTEMPTS;
}

export function recordFailure(ip) {
  const now = Date.now();
  const record = failedAttempts.get(ip) || { count: 0, first: now };
  record.count += 1;
  failedAttempts.set(ip, record);
}

export function requireAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!verifyToken(token)) {
    return res.status(401).json({ error: "unauthorized" });
  }
  return next();
}
