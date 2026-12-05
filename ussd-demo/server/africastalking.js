import { config } from "./config.js";

// Send SMS through Africa's Talking's REST API using Node's built-in fetch.
// No SDK dependency, so the project installs with just express + dotenv.
export async function sendSms({ to, message }) {
  if (config.dryRun) {
    console.log(`[sms:dry-run] to=***${String(to).slice(-2)} ${JSON.stringify(message)}`);
    return { ok: true, dryRun: true };
  }

  const body = new URLSearchParams();
  body.set("username", config.at.username);
  body.set("to", to);
  body.set("message", message);
  if (config.at.senderId) body.set("from", config.at.senderId);

  const response = await fetch(`${config.at.baseUrl}/version1/messaging`, {
    method: "POST",
    headers: {
      apiKey: config.at.apiKey,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`AT SMS ${response.status}: ${detail.slice(0, 200)}`);
  }

  return { ok: true };
}

// Never mention abuse, the factory, or the reason for the report.
export function discreetMessage(code) {
  return `Your reference is ${code}. Reply STATUS ${code} for an update.`;
}
