import { Router } from "express";
import { store } from "../store.js";
import { sendSms } from "../africastalking.js";
import { samePhone } from "../phone.js";

const router = Router();

router.post("/", (req, res) => {
  // Acknowledge immediately; sending a reply is a separate outbound SMS.
  res.status(200).type("text/plain").send("OK");

  const { from = "", text = "", id = "", linkId = "" } = req.body || {};
  handleInbound({ from, text, id: id || linkId }).catch((error) =>
    console.error("[sms] handler failed:", error.message),
  );
});

async function handleInbound({ from, text, id }) {
  // Africa's Talking retries; ignore a message we have already processed.
  if (!store.markSmsSeen(id)) return;

  const match = String(text || "")
    .trim()
    .match(/^STATUS[\s:]+(\d{8})$/i);

  if (!match) {
    await sendSms({
      to: from,
      message: "Reply STATUS <8-digit code> to check a case.",
    });
    return;
  }

  const record = store.get(match[1]);
  if (!record) {
    await sendSms({ to: from, message: "No case found for that code." });
    return;
  }

  // If she consented to contact we stored a hash; require the same phone to read status.
  if (record.phoneHmac && !samePhone(from, record.phoneHmac)) {
    await sendSms({ to: from, message: "No case found for that code." });
    return;
  }

  const parts = [`Case ${record.code}: ${record.status.replace("_", " ")}`];
  if (record.escalated) parts.push("escalated");
  if ((record.reportCount || 1) > 1) {
    parts.push(`reported ${record.reportCount} times`);
  }
  await sendSms({ to: from, message: `${parts.join(", ")}.` });
}

export default router;
