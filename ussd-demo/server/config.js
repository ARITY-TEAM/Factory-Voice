import dotenv from "dotenv";

dotenv.config({ quiet: true });

const env = process.env;

const atUsername = env.AT_USERNAME || "";
const atApiKey = env.AT_API_KEY || "";

export const config = {
  port: Number(env.PORT || 3000),
  serviceCode: env.SERVICE_CODE || "*712#",
  dataFile: env.DATA_FILE || "data/cases.json",
  at: {
    username: atUsername,
    apiKey: atApiKey,
    senderId: env.AT_SENDER_ID || "",
    baseUrl:
      env.AT_BASE_URL ||
      (atUsername === "sandbox"
        ? "https://api.sandbox.africastalking.com"
        : "https://api.africastalking.com"),
  },
  // Without credentials the server still runs and logs SMS to the console.
  dryRun: !atUsername || !atApiKey,
  adminPassword: env.ADMIN_PASSWORD || "demo-admin",
  adminPasswordIsDefault: !env.ADMIN_PASSWORD,
  tokenSecret: env.ADMIN_TOKEN_SECRET || "dev-token-secret-change-me",
  tokenSecretIsDefault: !env.ADMIN_TOKEN_SECRET,
  phoneSecret: env.PHONE_HMAC_SECRET || "dev-phone-secret-change-me",
  phoneSecretIsDefault: !env.PHONE_HMAC_SECRET,
  corsOrigins: (env.CORS_ORIGINS || "*")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
};
