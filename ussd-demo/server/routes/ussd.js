import { Router } from "express";
import { handleUssd } from "../../web/ussd-engine.js";
import { store } from "../store.js";
import { phoneHmac } from "../phone.js";
import { discreetMessage, sendSms } from "../africastalking.js";

const router = Router();

router.post("/", (req, res) => {
  const {
    sessionId = "",
    // serviceCode is unused by the menu but kept for logging/debugging.
    phoneNumber = "",
    text = "",
  } = req.body || {};

  const callerHash = phoneHmac(phoneNumber);

  const result = handleUssd({
    text,
    deps: {
      createCase: ({ severity, contactConsent }) =>
        store.create({
          severity,
          contactConsent,
          phoneHmac: callerHash,
          sourceSession: sessionId,
        }),
      getCase: (code) => store.get(code),
      reportAgain: (code) => store.reportAgain(code, callerHash, sessionId),
    },
  });

  // Africa's Talking expects a plain-text CON/END reply.
  res.type("text/plain").send(result.reply);

  // Send after replying so a slow SMS API call cannot delay the USSD screen.
  if (
    result.action?.type === "case_created" &&
    result.action.isNew &&
    result.action.contactConsent
  ) {
    sendSms({ to: phoneNumber, message: discreetMessage(result.action.code) }).catch(
      (error) => console.error("[sms] send failed:", error.message),
    );
  }
});

export default router;
