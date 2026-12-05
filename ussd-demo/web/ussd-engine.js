// Single source of truth for the USSD menu.
// Imported by the browser simulator (web/app.js) and the server (server/routes/ussd.js),
// so the demo and the real Africa's Talking flow cannot drift apart.
//
// The engine is stateless: it replays the cumulative `text` chain that Africa's Talking
// sends on every request ("1*2*1"), so it works without server-side session storage.

export const SEVERITIES = ["early", "serious", "emergency"];
export const STATUSES = ["new", "acknowledged", "in_progress", "resolved"];

export const LANGUAGE_PROMPT = "CON Welcome\n1 English\n2 \u12a0\u121b\u122d\u129b";

const EN = {
  main: "CON Main menu\n1 Report a concern\n2 Check or repeat\n9 Language\n0 Exit",
  severity: "CON How urgent is it?\n1 Early warning\n2 Serious\n3 Emergency\n0 Exit",
  consent: "CON May we send one discreet SMS?\n1 Yes\n2 No\n0 Exit",
  codePrompt: "CON Enter your 8-digit case code\n0 Exit",
  created: (code) =>
    `END Thank you. Case code: ${code}\nKeep it private.`,
  notFound: "END No case found.",
  statusMenu: (c) =>
    `CON Case ${c.code}\n${statusEn(c)}\n1 Report it again\n2 Main menu\n0 Exit`,
  repeatConfirm: (c) =>
    `CON Report it again as ${c.severity}?\n1 Yes\n2 No\n0 Exit`,
  repeated: (c) => `END Recorded. Case ${c.code} escalated.`,
  goodbye: "END Goodbye.",
};

const AM = {
  main: "CON \u12cb\u1293 \u121d\u1293\u120c\n1 \u124d\u130d \u122a\u1334\u122d\u1275\n2 \u1218\u1348\u1270\u123d/\u1218\u12f5\u1308\u121d\n9 \u124b\u129b\u124b\n0 \u12cd\u1323",
  severity: "CON \u1201\u1294\u1273\u12cd \u12a5\u1295\u12f4\u1275 \u1290\u12cd?\n1 \u1240\u12f5\u121e \u121b\u1235\u1320\u1295\u1240\u1242\u12eb\n2 \u12a8\u1263\u12f5\n3 \u12a0\u1235\u1278\u12b3\u12ed\n0 \u12cd\u1323",
  consent: "CON \u12a0\u1295\u12f5 \u121a\u1235\u1325\u122b\u12ca SMS \u12a5\u1295\u120b\u12ad?\n1 \u12a0\u12ce\n2 \u12a0\u12ed\n0 \u12cd\u1323",
  codePrompt: "CON \u1263\u1208 8 \u12a0\u1203\u12dd \u12ae\u12f5 \u12eb\u1235\u1308\u1261\n0 \u12cd\u1323",
  created: (code) =>
    `END \u12a0\u1218\u1230\u130d\u1293\u1208\u1211\u1362 \u12ae\u12f5: ${code}\n\u121a\u1235\u1325\u122b\u12ca \u12eb\u12f5\u122d\u1309\u1275\u1362`,
  notFound: "END \u1309\u12f3\u12ed \u12a0\u120d\u1270\u1308\u1298\u121d\u1362",
  statusMenu: (c) =>
    `CON \u1309\u12f3\u12ed ${c.code}\n${statusAm(c)}\n1 \u12a5\u1295\u12f0\u1308\u1293 \u122a\u1334\u122d\u1275\n2 \u12cb\u1293 \u121d\u1293\u120c\n0 \u12cd\u1323`,
  repeatConfirm: (c) =>
    `CON \u12a5\u1295\u12f0\u1308\u1293 ${severityAm(c.severity)} \u122a\u1334\u122d\u1275?\n1 \u12a0\u12ce\n2 \u12a0\u12ed\n0 \u12cd\u1323`,
  repeated: (c) =>
    `END \u1270\u1218\u12dd\u130d\u1267\u120d\u1362 \u1309\u12f3\u12ed ${c.code} \u1270\u1320\u1293\u12ad\u122f\u120d\u1362`,
  goodbye: "END \u12f0\u1205\u1293 \u1201\u1291\u1362",
};

const EN_STATUS = {
  new: "new",
  acknowledged: "acknowledged",
  in_progress: "in progress",
  resolved: "resolved",
};

const AM_STATUS = {
  new: "\u12a0\u12f2\u1235",
  acknowledged: "\u1270\u1240\u1265\u120f\u120d",
  in_progress: "\u1260\u1202\u12f0\u1275",
  resolved: "\u1270\u1348\u1275\u1277\u120d",
};

const AM_SEVERITY = {
  early: "\u1240\u12f5\u121e",
  serious: "\u12a8\u1263\u12f5",
  emergency: "\u12a0\u1235\u1278\u12b3\u12ed",
};

function statusEn(c) {
  return `${EN_STATUS[c.status] ?? c.status}${c.escalated ? ", escalated" : ""}`;
}

function statusAm(c) {
  return `${AM_STATUS[c.status] ?? c.status}${c.escalated ? ", \u1270\u1320\u1293\u12ad\u122f\u120d" : ""}`;
}

function severityAm(severity) {
  return AM_SEVERITY[severity] ?? severity;
}

function textFor(lang) {
  return lang === "am" ? AM : EN;
}

/**
 * Handle one USSD request.
 *
 * @param {object} input
 * @param {string} input.text      Cumulative Africa's Talking text chain, e.g. "1*2*1".
 * @param {object} input.deps
 * @param {(args: {severity: string, contactConsent: boolean}) => {code: string}} input.deps.createCase
 * @param {(code: string) => object|null} input.deps.getCase
 * @param {(code: string) => object|null} input.deps.reportAgain
 * @returns {{reply: string, action?: object}}
 */
export function handleUssd({ text = "", deps }) {
  const raw = String(text ?? "").trim();

  if (raw === "") {
    return { reply: LANGUAGE_PROMPT };
  }

  const parts = raw.split("*");
  const first = parts[0];

  if (first !== "1" && first !== "2") {
    return { reply: LANGUAGE_PROMPT };
  }

  let lang = first === "2" ? "am" : "en";
  let step = "main";
  let severity = null;
  let selectedCase = null;

  for (let i = 1; i < parts.length; i += 1) {
    const input = parts[i];

    if (input === "") continue;

    if (input === "0") {
      return { reply: textFor(lang).goodbye };
    }

    // 9 switches language on menu screens. It is not special while typing a code.
    if (input === "9" && step !== "code") {
      lang = lang === "en" ? "am" : "en";
      continue;
    }

    const t = textFor(lang);

    if (step === "main") {
      if (input === "1") step = "severity";
      else if (input === "2") step = "code";
      // Any other value just re-renders the main menu.
    } else if (step === "severity") {
      if (input === "1") {
        severity = "early";
        step = "consent";
      } else if (input === "2") {
        severity = "serious";
        step = "consent";
      } else if (input === "3") {
        severity = "emergency";
        step = "consent";
      }
      // Invalid input leaves us on the severity screen.
    } else if (step === "consent") {
      if (input === "1" || input === "2") {
        const contactConsent = input === "1";
        const created = deps.createCase({ severity, contactConsent });
        return {
          reply: t.created(created.code),
          action: {
            type: "case_created",
            code: created.code,
            severity,
            contactConsent,
            isNew: created.isNew === true,
          },
        };
      }
      // Invalid input leaves us on the consent screen.
    } else if (step === "code") {
      const code = input.replace(/\D/g, "");
      if (code.length !== 8) {
        return { reply: t.notFound };
      }
      const found = deps.getCase(code);
      if (!found) {
        return { reply: t.notFound };
      }
      selectedCase = found;
      step = "status";
      // If this is the last input, the status screen is rendered below.
    } else if (step === "status") {
      if (input === "1") step = "repeat_confirm";
      else if (input === "2") step = "main";
      // Invalid input re-renders the status screen.
    } else if (step === "repeat_confirm") {
      if (input === "1") {
        const updated = deps.reportAgain
          ? deps.reportAgain(selectedCase.code)
          : selectedCase;
        if (!updated) {
          return { reply: t.notFound };
        }
        return {
          reply: t.repeated(updated),
          action: { type: "case_repeated", code: updated.code },
        };
      } else if (input === "2") {
        step = "main";
      }
      // Invalid input re-renders the confirmation screen.
    }
  }

  if (step === "severity") return { reply: textFor(lang).severity };
  if (step === "consent") return { reply: textFor(lang).consent };
  if (step === "code") return { reply: textFor(lang).codePrompt };
  if (step === "status" && selectedCase) {
    return { reply: textFor(lang).statusMenu(selectedCase) };
  }
  if (step === "repeat_confirm" && selectedCase) {
    return { reply: textFor(lang).repeatConfirm(selectedCase) };
  }
  return { reply: textFor(lang).main };
}
