import crypto from "node:crypto";

// USSD handsets can only send digits, so the code must be numeric.
// Eight random digits gives ~90 million values instead of a guessable 4-digit space.
export function generateCode() {
  return String(crypto.randomInt(10_000_000, 100_000_000));
}
