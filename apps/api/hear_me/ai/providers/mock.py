"""Deterministic local/test mock AI provider implementing the AIProvider contract."""

import json
import re
from typing import Optional

from hear_me.categories import CATEGORY_IDS, CATEGORY_LABELS
from hear_me.complaints.categories import COMPLAINT_CATEGORY_LABELS

from .base import AIProvider, ChatResult, TranscriptionResult, TranslationResult

SUPPORT_RULES = (
    (
        "immediate_safety",
        (
            "danger",
            "threat",
            "unsafe",
            "tonight",
            "kill",
            "hit me",
            "attack",
            "አደጋ",
            "ማስፈራራት",
            "ያስፈራራኛል",
            "ደህንነቴ",
            "ዛሬ ማታ",
        ),
        "Mentions immediate danger or threats to physical safety.",
    ),
    (
        "medical_care",
        (
            "doctor",
            "hurt",
            "medical",
            "clinic",
            "hospital",
            "injured",
            "bleeding",
            "pain",
            "ሐኪም",
            "ሆስፒታል",
            "ክሊኒክ",
            "ተጎድቻለሁ",
            "ህመም",
        ),
        "Indicates physical injury or need for medical evaluation.",
    ),
    (
        "safe_accommodation",
        (
            "shelter",
            "accommodation",
            "nowhere to sleep",
            "no safe place",
            "somewhere safe",
            "homeless",
            "መጠለያ",
            "የምተኛበት",
            "ደህንነቱ የተጠበቀ ቦታ",
        ),
        "Indicates need for temporary or safe housing.",
    ),
    (
        "psychosocial_support",
        (
            "counsel",
            "talk to someone",
            "crying",
            "stressed",
            "scared",
            "trauma",
            "ማማከር",
            "ማውራት",
            "ጭንቀት",
            "ፍርሃት",
        ),
        "Expresses emotional distress or desire to speak with a supportive person.",
    ),
    (
        "legal_assistance",
        (
            "legal",
            "rights",
            "court",
            "lawyer",
            "contract",
            "ህግ",
            "መብት",
            "ፍርድ ቤት",
            "ጠበቃ",
        ),
        "Asks about rights or legal options.",
    ),
    (
        "protection_services",
        (
            "protection",
            "forced",
            "force me",
            "marry",
            "harass",
            "coercion",
            "ጥበቃ",
            "ያስገድዱኛል",
            "ትዳር",
            "ትንኮሳ",
        ),
        "Describes coercion, harassment, or protection needs.",
    ),
    (
        "child_protection",
        (
            "minor",
            "under 18",
            "i am 16",
            "i am 17",
            "child",
            "16 አመቴ",
            "17 አመቴ",
            "ልጅ",
            "ከ18 በታች",
        ),
        "Indicates the person may be under 18 and require youth-safe support.",
    ),
    (
        "food_basic_needs",
        ("food", "hungry", "basic needs", "water", "ምግብ", "ርሃብ", "መሰረታዊ ፍላጎት"),
        "Mentions food or urgent basic necessities.",
    ),
    (
        "transportation",
        ("transport", "travel", "bus fare", "መጓጓዣ", "ትራንስፖርት", "የአውቶቡስ"),
        "Mentions transportation barriers or travel assistance.",
    ),
    (
        "financial_economic_support",
        ("money", "financial", "economic", "rent", "ገንዘብ", "ኢኮኖሚ", "ኪራይ"),
        "Mentions financial hardship or economic support needs.",
    ),
    (
        "worker_rights_exploitation_support",
        (
            "wages",
            "salary",
            "pay",
            "employer",
            "supervisor",
            "factory",
            "withheld",
            "exploitation",
            "overtime",
            "ደመወዝ",
            "አሰሪ",
            "ፋብሪካ",
            "ብዝበዛ",
        ),
        "Describes workplace wage withholding, supervisor mistreatment, or labor exploitation.",
    ),
)

COMPLAINT_RULES = (
    ("sexual_harassment", ("sexual", "touch", "assault", "grop", "ጾታዊ"), "Describes unwanted sexual conduct or harassment."),
    ("threats", ("threat", "kill", "hurt me", "harm", "tonight", "ማስፈራራት", "ያስፈራራኛል"), "Describes threats of harm or retaliation."),
    ("verbal_harassment", ("yell", "insult", "scream", "verbal", "abuse", "ስድብ", "ጩኸት"), "Describes verbal abuse or intimidation."),
    ("unsafe_conditions", ("unsafe", "machine", "chemical", "injury", "injured", "ventilation", "fire", "አደገኛ", "ማሽን"), "Describes hazardous or unsafe workplace conditions."),
    ("unfair_treatment", ("wage", "salary", "pay", "withheld", "overtime", "fired", "unfair", "ደመወዝ", "ፍትሃዊ"), "Describes unfair treatment, withheld wages, or workplace retaliation."),
)

ETHIOPIC_RE = re.compile(r"[\u1200-\u137F]")


def _extract_section(message: str, marker: str) -> str:
    pattern = re.compile(
        rf"{re.escape(marker)}:\s*(.*?)(?:\n[A-Z_]+:|\Z)", re.DOTALL
    )
    match = pattern.search(message)
    return match.group(1).strip() if match else ""


class MockAIProvider(AIProvider):
    """Offline deterministic provider for local dev and baseline smoke tests."""

    provider_name = "mock"

    def is_configured(self) -> bool:
        return True

    def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        source_language: Optional[str] = None,
    ) -> TranscriptionResult:
        if source_language == "amh":
            sample = "በስራ ቦታ ደመወዜ ተይዟል እና እርዳታ እፈልጋለሁ።"
        else:
            sample = "My supervisor withheld my wages and I need support options."
        return TranscriptionResult(
            text=sample,
            detected_language=source_language or "eng",
            provider=self.provider_name,
        )

    def translate(
        self,
        *,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> TranslationResult:
        has_ethiopic = bool(ETHIOPIC_RE.search(text))
        inferred_source = source_language or ("amh" if has_ethiopic else "eng")
        if inferred_source == target_language:
            return TranslationResult(
                translated_text=text,
                source_language=inferred_source,
                target_language=target_language,
                provider=self.provider_name,
            )

        if target_language == "eng":
            translated = (
                f"[Mock EN translation] {text}"
                if not has_ethiopic
                else "I need safe workplace support and information about my options."
            )
        else:
            translated = "ደህንነቱ የተጠበቀ የድጋፍ አማራጮችን እና መረጃ እፈልጋለሁ።"

        return TranslationResult(
            translated_text=translated,
            source_language=inferred_source,
            target_language=target_language,
            provider=self.provider_name,
        )

    def chat(
        self,
        *,
        message: str,
        temperature: float = 0.2,
        max_tokens: int = 900,
    ) -> ChatResult:
        domain = _extract_section(message, "CATEGORY_DOMAIN") or "support"
        preferred_lang = _extract_section(message, "RESPONSE_LANGUAGE") or "eng"
        user_text = _extract_section(message, "USER_SCENARIO") or message
        lowered = user_text.lower()

        suggested = []
        identified_needs = []

        if domain == "complaint":
            for cat_id, keywords, reason in COMPLAINT_RULES:
                if any(kw in lowered for kw in keywords):
                    suggested.append(
                        {
                            "categoryId": cat_id,
                            "categoryName": COMPLAINT_CATEGORY_LABELS[cat_id],
                            "reason": reason,
                            "confidence": 0.78,
                        }
                    )
                    identified_needs.append(cat_id)
        else:
            found = {}
            for cat_id, keywords, reason in SUPPORT_RULES:
                if any(kw in lowered for kw in keywords):
                    found[cat_id] = reason
            for cat_id in CATEGORY_IDS:
                if cat_id in found:
                    suggested.append(
                        {
                            "categoryId": cat_id,
                            "categoryName": CATEGORY_LABELS[cat_id],
                            "reason": found[cat_id],
                            "confidence": 0.78,
                        }
                    )
                    identified_needs.append(cat_id)

        urgent_cues = (
            "danger",
            "threat",
            "tonight",
            "kill",
            "hit me",
            "attack",
            "no safe place",
            "nowhere to sleep",
            "አደጋ",
            "ያስፈራራኛል",
            "ዛሬ ማታ",
        )
        is_urgent = any(cue in lowered for cue in urgent_cues)
        is_medium = bool(suggested) and not is_urgent

        risk_level = "urgent" if is_urgent else ("medium" if is_medium else "low")
        word_count = len(user_text.split())
        requires_clarification = word_count < 4 or not suggested

        if is_urgent:
            safety_guidance = (
                "ከፍተኛ አደጋ ካለ እባክዎ መጀመሪያ ደህንነትዎን ያስቀድሙ፤ ከተቻለ ወደ ደህና ቦታ ይሂዱ። ይህ መድረክ የአደጋ ጊዜ አገልግሎት አይደለም።"
                if preferred_lang == "amh"
                else "If anyone may be in immediate danger, prioritize physical safety first and move to a safer place if possible. This platform is not an emergency service."
            )
        else:
            safety_guidance = (
                "እነዚህ የድጋፍ አማራጮች በመረጃ ደረጃ ብቻ የቀረቡ ናቸው፤ አገልግሎቶች መገኘታቸውን በቀጥታ ያረጋግጡ።"
                if preferred_lang == "amh"
                else "Suggestions are informational only and do not guarantee service availability. You remain in control of what you select."
            )

        if not suggested:
            summary = (
                "The description did not clearly match a specific workplace or support category."
            )
            clarification_q = (
                "እባክዎ የሚፈልጉትን ድጋፍ (ለምሳሌ የህክምና፣ የህግ፣ የመጠለያ ወይም የስራ ቦታ ችግር) በጥቂቱ ይግለጹ ወይም ከዝርዝሩ በእጅ ይምረጡ።"
                if preferred_lang == "amh"
                else "Could you share a little more about what kind of help you need (such as safety, medical care, housing, legal rights, or workplace pay), or choose a category manually?"
            )
            response_text = clarification_q
        else:
            labels = ", ".join(item["categoryName"] for item in suggested[:3])
            summary = f"The description points to needs related to: {labels}."
            clarification_q = ""
            if preferred_lang == "amh":
                response_text = (
                    f"ያጋሩትን ሁኔታ መሠረት በማድረግ የሚከተሉት አማራጮች ሊጠቅሙ ይችላሉ፦ {labels}። "
                    "እባክዎ ከመምረጥዎ በፊት እያንዳንዱን አማራጭ ይገምግሙ።"
                )
            else:
                response_text = (
                    f"Thank you for sharing what happened. Based on your description, support options related to {labels} may be relevant. "
                    "Please review each suggestion before accepting it."
                )

        payload = {
            "situationSummary": summary,
            "identifiedNeeds": identified_needs,
            "suggestedCategories": suggested,
            "riskLevel": risk_level,
            "safetyGuidance": safety_guidance,
            "response": response_text,
            "requiresClarification": requires_clarification,
            "clarificationQuestion": clarification_q,
        }
        return ChatResult(
            content=json.dumps(payload, ensure_ascii=False),
            model="mock-v1",
            provider=self.provider_name,
        )
