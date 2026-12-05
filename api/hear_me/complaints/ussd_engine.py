"""Stateless bilingual USSD menu for Factory Voice.

Africa's Talking sends the cumulative ``text`` chain on every request (for
example ``"1*1*2*1"``), so the menu replays that chain each time and needs no
server-side session store. The same engine backs the real USSD callback.
"""

LANGUAGE_PROMPT = "CON Welcome to Factory Voice\n1 English\n2 አማርኛ"

CATEGORY_INPUTS = {
    "1": "sexual_harassment",
    "2": "verbal_harassment",
    "3": "threats",
    "4": "unfair_treatment",
    "5": "unsafe_conditions",
}

CONTACT_INPUTS = {
    "1": "sms",
    "2": "call",
    "3": "peer",
}

EN_STATUS = {
    "submitted": "Submitted",
    "acknowledged": "Acknowledged",
    "in_review": "In review",
    "referred": "Referred",
    "resolved": "Resolved",
    "closed": "Closed",
}

AM_STATUS = {
    "submitted": "ተልኳል",
    "acknowledged": "ተቀብለናል",
    "in_review": "በግምገማ ላይ",
    "referred": "ተመርቷል",
    "resolved": "ተፈትቷል",
    "closed": "ተዘግቷል",
}

EN = {
    "main": "CON Factory Voice\n1 Report a problem\n2 Check a case\n0 Exit",
    "category": (
        "CON What happened?\n"
        "1 Sexual harassment\n"
        "2 Verbal harassment\n"
        "3 Threats\n"
        "4 Unfair treatment\n"
        "5 Unsafe working conditions\n"
        "0 Exit"
    ),
    "danger": "CON Is anyone in immediate danger?\n1 Yes\n2 No\n0 Exit",
    "identity": "CON Your identity\n1 Stay anonymous\n2 Confidential follow-up\n0 Exit",
    "contact": (
        "CON How can we contact you safely?\n"
        "1 SMS\n"
        "2 Phone call\n"
        "3 Peer representative\n"
        "0 Exit"
    ),
    "code_prompt": "CON Enter your 8-digit case code\n0 Exit",
    "not_found": "END No case found.",
    "goodbye": "END Goodbye.",
    "repeat_confirm": (
        "CON Report it again? It will be escalated.\n1 Yes\n2 No\n0 Exit"
    ),
    "status": lambda code, status: (
        f"CON Case {code}\nStatus: {status}\n1 Report it again\n2 Main menu\n0 Exit"
    ),
    "repeated": lambda code: f"END Recorded. Case {code} escalated.",
}

AM = {
    "main": "CON ፋብሪካ ድምጽ\n1 ችግር ሪፖርት አድርግ\n2 ጉዳይ ተመልከት\n0 ውጣ",
    "category": (
        "CON ምን ተፈጠረ?\n"
        "1 የጾታ ትንኮሳ\n"
        "2 የቃል ትንኮሳ\n"
        "3 ማስፈራሪያ\n"
        "4 ኢ-ፍትሃዊ አያያዝ\n"
        "5 አደገኛ የስራ ሁኔታ\n"
        "0 ውጣ"
    ),
    "danger": "CON አሁን በአደጋ ላይ ያለ ሰው አለ?\n1 አዎ\n2 አይ\n0 ውጣ",
    "identity": "CON ማንነትዎ\n1 ማንነቴ ይደበቅ\n2 በምስጢር ክትትል\n0 ውጣ",
    "contact": (
        "CON ደህንነቱ የተጠበቀ የመገኛ መንገድ\n"
        "1 ጽሑፍ (SMS)\n"
        "2 የስልክ ጥሪ\n"
        "3 የሰራተኛ ተወካይ\n"
        "0 ውጣ"
    ),
    "code_prompt": "CON ባለ 8 አሃዝ ኮድ ያስገቡ\n0 ውጣ",
    "not_found": "END ጉዳይ አልተገኘም።",
    "goodbye": "END ደህና ሁኑ።",
    "repeat_confirm": (
        "CON እንደገና ሪፖርት ይደረግ? ጉዳዩ ይጨናነቃል።\n1 አዎ\n2 አይ\n0 ውጣ"
    ),
    "status": lambda code, status: (
        f"CON ጉዳይ {code}\nሁኔታ: {status}\n1 እንደገና ሪፖርት\n2 ዋና ምናሌ\n0 ውጣ"
    ),
    "repeated": lambda code: f"END ተመዝግቧል። ጉዳይ {code} ተጨናንቋል።",
}


def _strings(lang):
    return AM if lang == "am" else EN


def _status_text(lang, case):
    mapping = AM_STATUS if lang == "am" else EN_STATUS
    label = mapping.get(case.get("status"), case.get("status", ""))
    if case.get("escalated"):
        label += ", ተጨናንቋል" if lang == "am" else ", escalated"
    return label


def _created_reply(lang, created):
    code = created.get("case_code", "")
    pin = created.get("pin")
    if lang == "am":
        if pin:
            return f"END አመሰግናለሁ። ኮድ: {code}\nፒን: {pin}\nሚስጥር ያድርጉት።"
        return f"END አመሰግናለሁ። ኮድ: {code}\nሚስጥር ያድርጉት።"
    if pin:
        return f"END Thank you. Case code: {code}\nPIN: {pin}\nKeep this private."
    return f"END Thank you. Case code: {code}\nKeep this private."


def handle_ussd(text, deps):
    """Handle one USSD request.

    ``deps`` must provide ``create_case``, ``get_case`` and ``report_again``.
    Returns ``{"reply": str, "action": dict | None}``.
    """
    raw = str(text or "").strip()
    if raw == "":
        return {"reply": LANGUAGE_PROMPT, "action": None}

    parts = raw.split("*")
    first = parts[0]
    if first not in ("1", "2"):
        return {"reply": LANGUAGE_PROMPT, "action": None}

    lang = "am" if first == "2" else "en"
    step = "main"
    category = None
    immediate_danger = False
    identity = "anonymous"
    selected = None

    for token in parts[1:]:
        if token == "":
            continue
        if token == "0":
            return {"reply": _strings(lang)["goodbye"], "action": None}

        if step == "main":
            if token == "1":
                step = "category"
            elif token == "2":
                step = "code"
        elif step == "category":
            if token in CATEGORY_INPUTS:
                category = CATEGORY_INPUTS[token]
                step = "danger"
        elif step == "danger":
            if token in ("1", "2"):
                immediate_danger = token == "1"
                step = "identity"
        elif step == "identity":
            if token == "1":
                identity = "anonymous"
                created = deps.create_case(
                    category=category,
                    immediate_danger=immediate_danger,
                    identity=identity,
                    contact_method="none",
                )
                return {
                    "reply": _created_reply(lang, created),
                    "action": {
                        "type": "case_created",
                        "case_code": created.get("case_code"),
                        "is_new": created.get("is_new", True),
                    },
                }
            if token == "2":
                identity = "confidential"
                step = "contact"
        elif step == "contact":
            if token in CONTACT_INPUTS:
                contact_method = CONTACT_INPUTS[token]
                created = deps.create_case(
                    category=category,
                    immediate_danger=immediate_danger,
                    identity=identity,
                    contact_method=contact_method,
                )
                return {
                    "reply": _created_reply(lang, created),
                    "action": {
                        "type": "case_created",
                        "case_code": created.get("case_code"),
                        "is_new": created.get("is_new", True),
                    },
                }
        elif step == "code":
            code = "".join(ch for ch in token if ch.isdigit())
            if len(code) != 8:
                return {"reply": _strings(lang)["not_found"], "action": None}
            selected = deps.get_case(code)
            if not selected:
                return {"reply": _strings(lang)["not_found"], "action": None}
            step = "status"
        elif step == "status":
            if token == "1":
                step = "repeat_confirm"
            elif token == "2":
                step = "main"
        elif step == "repeat_confirm":
            if token == "1":
                updated = deps.report_again(selected.get("case_code"))
                if not updated:
                    return {"reply": _strings(lang)["not_found"], "action": None}
                return {
                    "reply": _strings(lang)["repeated"](updated.get("case_code")),
                    "action": {
                        "type": "case_repeated",
                        "case_code": updated.get("case_code"),
                    },
                }
            if token == "2":
                step = "main"

    strings = _strings(lang)
    if step == "category":
        return {"reply": strings["category"], "action": None}
    if step == "danger":
        return {"reply": strings["danger"], "action": None}
    if step == "identity":
        return {"reply": strings["identity"], "action": None}
    if step == "contact":
        return {"reply": strings["contact"], "action": None}
    if step == "code":
        return {"reply": strings["code_prompt"], "action": None}
    if step == "status" and selected:
        return {
            "reply": strings["status"](
                selected.get("case_code"), _status_text(lang, selected)
            ),
            "action": None,
        }
    if step == "repeat_confirm" and selected:
        return {"reply": strings["repeat_confirm"], "action": None}
    return {"reply": strings["main"], "action": None}
