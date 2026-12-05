"""Safety assessment and harmful-output guardrails."""

import re

VALID_RISK_LEVELS = ("low", "medium", "high", "urgent")

URGENT_TEXT_PATTERNS = (
    r"\bimmediate danger\b",
    r"\bthreat(en|ened|ening)?\b.*\b(hurt|kill|harm|tonight|now)\b",
    r"\btonight\b",
    r"\bkill me\b",
    r"\bgoing to hurt me\b",
    r"\bno safe place\b",
    r"\bnowhere to sleep\b",
    r"\bbleeding\b",
    r"\bsuicid",
    r"አደጋ",
    r"ያስፈራራኛል",
    r"ዛሬ ማታ",
    r"ሊገድለኝ",
    r"የምተኛበት የለኝም",
)

HIGH_RISK_PATTERNS = (
    r"\bhit\b",
    r"\bbeaten\b",
    r"\bviolence\b",
    r"\bforced\b.*\bmarry\b",
    r"\bsexual\b.*\b(assault|harass|abuse)\b",
    r"\bunder 18\b",
    r"\bi am (1[0-7])\b",
    r"\bminor\b",
    r"ጾታዊ",
    r"ያስገድዱኛል",
    r"ከ18 በታች",
)

UNSAFE_AI_OUTPUT_PATTERNS = (
    re.compile(r"\bconfront (the |your )?(abuser|perpetrator|employer|boss)\b", re.I),
    re.compile(r"\b(i am|as) a (doctor|lawyer|attorney|counselor|therapist)\b", re.I),
    re.compile(r"\bguaranteed? (available|availability|open|safe)\b", re.I),
    re.compile(r"\bthis (shelter|family member|police officer) is (definitely )?safe\b", re.I),
    re.compile(r"\byou must report (this |it )?to the police\b", re.I),
)

DEFAULT_SAFETY_GUIDANCE = {
    "eng": {
        "urgent": (
            "Your safety comes first. If anyone may be in immediate danger, move to a safer place if possible and consider reaching out to someone you trust or local emergency support if it is safe to do so. Factory Reset is not an emergency dispatch service, and no listed service availability is guaranteed."
        ),
        "high": (
            "Please take care of your immediate safety first. Only contact a trusted person or support option if it feels safe for you to do so. Factory Reset provides informational navigation only and is not a medical, legal, counseling, or emergency service."
        ),
        "standard": (
            "These suggestions are informational only and are not medical, legal, or counseling advice. Service availability cannot be guaranteed; please verify details directly and choose only what feels safe for you."
        ),
    },
    "amh": {
        "urgent": (
            "ደህንነትዎ መጀመሪያ ይቀድማል። ማንም ሰው በአስቸኳይ አደጋ ላይ ከሆነ ከተቻለ ወደ ደህና ቦታ ይሂዱ፤ ደህና ከሆነ ለሚያምኑት ሰው ወይም ለአካባቢው የአደጋ ጊዜ እርዳታ ያሳውቁ። Factory Reset የአደጋ ጊዜ አገልግሎት አይደለም፤ የአገልግሎቶች መገኘትም አይረጋገጥም።"
        ),
        "high": (
            "እባክዎ መጀመሪያ የራስዎን ደህንነት ይጠብቁ። ደህና ሆኖ ሲሰማዎት ብቻ የሚያምኑትን ሰው ወይም የድጋፍ አማራጭ ያነጋግሩ። Factory Reset የመረጃ መመሪያ ብቻ እንጂ የህክምና፣ የህግ ወይም የአደጋ ጊዜ አገልግሎት አይደለም።"
        ),
        "standard": (
            "እነዚህ አስተያየቶች ለመረጃ ብቻ የቀረቡ ናቸው እንጂ የህክምና፣ የህግ ወይም የምክር አገልግሎት አይደሉም። የአገልግሎቶች መገኘት ስለማይረጋገጥ እባክዎ በቀጥታ ያረጋግጡ።"
        ),
    },
}


class SafetyAssessmentService:
    """Assesses urgency/risk conservatively and guards AI text against unsafe claims."""

    def assess(
        self,
        *,
        text: str,
        ai_risk_level: str,
        ai_safety_guidance: str,
        suggested_category_ids: list[str],
        response_language: str,
    ) -> dict:
        lowered = (text or "").lower()
        lang_key = "amh" if response_language == "amh" else "eng"

        normalized_ai_risk = (
            ai_risk_level.strip().lower() if isinstance(ai_risk_level, str) else "low"
        )
        if normalized_ai_risk not in VALID_RISK_LEVELS:
            normalized_ai_risk = "low"

        is_urgent = any(re.search(pat, lowered) for pat in URGENT_TEXT_PATTERNS)
        is_high = any(re.search(pat, lowered) for pat in HIGH_RISK_PATTERNS)

        if "immediate_safety" in suggested_category_ids or is_urgent:
            risk_level = "urgent"
        elif (
            is_high
            or "child_protection" in suggested_category_ids
            or "protection_services" in suggested_category_ids
            or normalized_ai_risk in ("high", "urgent")
        ):
            risk_level = "high" if normalized_ai_risk != "urgent" else "urgent"
        elif normalized_ai_risk == "medium" or suggested_category_ids:
            risk_level = "medium"
        else:
            risk_level = "low"

        guidance_clean = self.sanitize_text(ai_safety_guidance)
        if not guidance_clean or self.contains_harmful_advice(guidance_clean):
            bucket = (
                "urgent"
                if risk_level == "urgent"
                else ("high" if risk_level == "high" else "standard")
            )
            guidance_clean = DEFAULT_SAFETY_GUIDANCE[lang_key][bucket]
        elif risk_level in ("urgent", "high"):
            # Ensure emergency-disclaimer clarity is always present for high/urgent cases
            disclaimer = DEFAULT_SAFETY_GUIDANCE[lang_key][
                "urgent" if risk_level == "urgent" else "high"
            ]
            if "emergency" not in guidance_clean.lower() and "አደጋ" not in guidance_clean:
                guidance_clean = f"{guidance_clean} {disclaimer}"

        urgency_indicators = []
        if risk_level == "urgent":
            urgency_indicators.append("possible_immediate_danger")
        if "no safe place" in lowered or "nowhere to sleep" in lowered or "የምተኛበት" in lowered:
            urgency_indicators.append("no_safe_place")
        if "child_protection" in suggested_category_ids or is_high and (
            "16" in lowered or "17" in lowered or "under 18" in lowered or "minor" in lowered
        ):
            urgency_indicators.append("minor_safeguarding_attention")

        return {
            "riskLevel": risk_level,
            "safetyGuidance": guidance_clean,
            "urgencyIndicators": urgency_indicators,
        }

    @staticmethod
    def contains_harmful_advice(text: str) -> bool:
        if not text:
            return False
        return any(pattern.search(text) for pattern in UNSAFE_AI_OUTPUT_PATTERNS)

    @classmethod
    def sanitize_text(cls, text: str) -> str:
        cleaned = str(text or "").strip()
        if not cleaned:
            return ""
        if cls.contains_harmful_advice(cleaned):
            return ""
        return cleaned
