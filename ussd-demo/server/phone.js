import crypto from "node:crypto";
import { config } from "./config.js";

// Normalize Ethiopian numbers so 09.., 9.. and +2519.. hash to the same value.
export function normalizePhone(raw) {
  let value = String(raw || "").replace(/[^\d+]/g, "");
  if (value.startsWith("+")) value = value.slice(1);
  if (value.startsWith("251")) return `+${value}`;
  if (value.startsWith("0")) return `+251${value.slice(1)}`;
  return `+${value}`;
}

// Keyed hash. A plain SHA-256 of a phone number is brute-forceable, so use HMAC.
export function phoneHmac(raw) {
  return crypto
    .createHmac("sha256", config.phoneSecret)
    .update(normalizePhone(raw))
    .digest("hex");
}

export function samePhone(raw, storedHmac) {
  if (!storedHmac) return false;
  const incoming = Buffer.from(phoneHmac(raw), "hex");
  const stored = Buffer.from(storedHmac, "hex");
  return (
    incoming.length === stored.length &&
    crypto.timingSafeEqual(incoming, stored)
  );
}
