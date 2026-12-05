import base64
import io
import json
import socket
import urllib.error
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse

from hear_me.ai.exceptions import (
    AIAuthenticationError,
    AIConfigurationError,
    AIInvalidResponseError,
    AIProviderUnavailableError,
    AIRateLimitError,
    AITimeoutError,
)
from hear_me.ai.providers.hasab import HasabAIProvider
from hear_me.ai.providers.factory import get_ai_provider
from hear_me.ai.providers.gemini import GeminiAIProvider
from hear_me.ai.services.audio import AudioTranscriptionService
from hear_me.ai.services import (
    CategoryRecommendationService,
    SafetyAssessmentService,
    ScenarioAnalysisOrchestrator,
)


class _FakeHttpResponse:
    def __init__(self, payload: dict):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        return False


def _http_error(code: int, payload: dict | None = None, headers: dict | None = None):
    body = json.dumps(payload or {"message": "error"}).encode("utf-8")
    return urllib.error.HTTPError(
        url="https://api.hasab.ai/api/v1/test",
        code=code,
        msg="error",
        hdrs=headers or {},
        fp=io.BytesIO(body),
    )


@override_settings(AI_PROVIDER="hasab", HASAB_API_KEY="test-secret-key-do-not-leak")
class HasabProviderUnitTests(TestCase):
    def test_upload_audio_sends_multipart_and_parses_transcription(self):
        captured = {}

        def fake_transport(req, timeout):
            captured["url"] = req.full_url
            captured["auth"] = req.get_header("Authorization")
            captured["content_type"] = req.get_header("Content-type")
            captured["body"] = req.data
            captured["timeout"] = timeout
            return _FakeHttpResponse(
                {
                    "status": "success",
                    "code": 201,
                    "data": {
                        "id": 101,
                        "transcription": "My supervisor withheld my wages.",
                        "source_language": "eng",
                    },
                }
            )

        provider = HasabAIProvider(transport=fake_transport)
        result = provider.transcribe_audio(
            audio_bytes=b"FAKEWEBMHEADERDATA1234567890",
            filename="sample.webm",
            content_type="audio/webm",
            source_language="eng",
        )
        self.assertEqual(captured["url"], "https://api.hasab.ai/api/v1/upload-audio")
        self.assertEqual(captured["auth"], "Bearer test-secret-key-do-not-leak")
        self.assertIn("multipart/form-data; boundary=", captured["content_type"])
        self.assertIn(b'name="source_language"\r\n\r\neng', captured["body"])
        self.assertIn(b'name="audio"; filename="sample.webm"', captured["body"])
        self.assertEqual(result.text, "My supervisor withheld my wages.")
        self.assertEqual(result.detected_language, "eng")

    def test_translate_sends_json_and_parses_response(self):
        captured = {}

        def fake_transport(req, timeout):
            captured["url"] = req.full_url
            captured["payload"] = json.loads(req.data.decode("utf-8"))
            return _FakeHttpResponse(
                {
                    "status": "success",
                    "data": {
                        "translation": {
                            "source_language": "amh",
                            "target_language": "eng",
                            "source_text": "ደመወዜ ተይዟል",
                            "translated_text": "My wages were withheld",
                        }
                    },
                }
            )

        provider = HasabAIProvider(transport=fake_transport)
        result = provider.translate(
            text="ደመወዜ ተይዟል",
            source_language="amh",
            target_language="eng",
        )
        self.assertEqual(captured["url"], "https://api.hasab.ai/api/v1/translate")
        self.assertEqual(captured["payload"]["source_language"], "amh")
        self.assertEqual(captured["payload"]["target_language"], "eng")
        self.assertEqual(result.translated_text, "My wages were withheld")

    def test_chat_parses_nested_message_content(self):
        def fake_transport(req, timeout):
            return _FakeHttpResponse(
                {
                    "message": {
                        "content": "Contact legal aid for support.",
                        "role": "assistant",
                    },
                    "usage": {"completion_tokens": 8, "prompt_tokens": 4},
                }
            )

        provider = HasabAIProvider(transport=fake_transport)
        result = provider.chat(message="I need legal help")

        self.assertEqual(result.content, "Contact legal aid for support.")
        self.assertEqual(result.provider, "hasab")

    def test_retries_transient_503_then_succeeds(self):
        calls = {"count": 0}

        def fake_transport(req, timeout):
            calls["count"] += 1
            if calls["count"] < 2:
                raise _http_error(503)
            return _FakeHttpResponse({"content": '{"ok": true}'})

        provider = HasabAIProvider(
            max_retries=2,
            transport=fake_transport,
            sleep_fn=lambda _: None,
        )
        res = provider.chat(message="test")
        self.assertEqual(calls["count"], 2)
        self.assertEqual(res.content, '{"ok": true}')

    def test_does_not_retry_401_authentication_error(self):
        calls = {"count": 0}

        def fake_transport(req, timeout):
            calls["count"] += 1
            raise _http_error(401)

        provider = HasabAIProvider(
            max_retries=2,
            transport=fake_transport,
            sleep_fn=lambda _: None,
        )
        with self.assertRaises(AIAuthenticationError):
            provider.chat(message="test")
        self.assertEqual(calls["count"], 1)

    def test_rate_limit_429_maps_to_rate_limit_error(self):
        def fake_transport(req, timeout):
            raise _http_error(429, headers={"Retry-After": "30"})

        provider = HasabAIProvider(
            max_retries=1,
            transport=fake_transport,
            sleep_fn=lambda _: None,
        )
        with self.assertRaises(AIRateLimitError) as ctx:
            provider.chat(message="test")
        self.assertEqual(ctx.exception.retry_after, 30)

    def test_timeout_maps_to_timeout_error(self):
        def fake_transport(req, timeout):
            raise socket.timeout("timed out")

        provider = HasabAIProvider(transport=fake_transport)
        with self.assertRaises(AITimeoutError):
            provider.chat(message="test")

    def test_invalid_json_maps_to_invalid_response_error(self):
        class _BadJsonResp:
            def read(self):
                return b"not-valid-json"

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        provider = HasabAIProvider(transport=lambda req, timeout: _BadJsonResp())
        with self.assertRaises(AIInvalidResponseError):
            provider.chat(message="test")

    @override_settings(HASAB_API_KEY="")
    def test_missing_credentials_raises_configuration_error(self):
        provider = HasabAIProvider()
        self.assertFalse(provider.is_configured())
        with self.assertRaises(AIConfigurationError):
            provider.chat(message="test")


@override_settings(
    AI_PROVIDER="gemini",
    GEMINI_API_KEY="test-gemini-key-do-not-leak",
    GEMINI_MODEL="gemini-test-model",
)
class GeminiProviderUnitTests(TestCase):
    def test_audio_transcription_sends_inline_audio_and_parses_text(self):
        captured = {}

        def fake_transport(request, timeout):
            captured["url"] = request.full_url
            captured["api_key"] = request.get_header("X-goog-api-key")
            captured["body"] = json.loads(request.data.decode("utf-8"))
            captured["timeout"] = timeout
            return _FakeHttpResponse(
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [{"text": "My supervisor withheld my wages."}]
                            }
                        }
                    ]
                }
            )

        provider = GeminiAIProvider(transport=fake_transport)
        result = provider.transcribe_audio(
            audio_bytes=b"FAKEWEBMHEADERDATA1234567890",
            filename="sample.webm",
            content_type="audio/webm",
            source_language="eng",
        )

        self.assertEqual(
            captured["url"],
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent",
        )
        self.assertEqual(captured["api_key"], "test-gemini-key-do-not-leak")
        parts = captured["body"]["contents"][0]["parts"]
        self.assertEqual(parts[1]["inlineData"]["mimeType"], "audio/webm")
        self.assertEqual(
            base64.b64decode(parts[1]["inlineData"]["data"]),
            b"FAKEWEBMHEADERDATA1234567890",
        )
        self.assertEqual(result.text, "My supervisor withheld my wages.")
        self.assertEqual(result.provider, "gemini")
        self.assertEqual(captured["timeout"], 45.0)

    def test_translate_sends_prompt_and_returns_provider_result(self):
        captured = {}

        def fake_transport(request, timeout):
            captured["body"] = json.loads(request.data.decode("utf-8"))
            return _FakeHttpResponse(
                {
                    "candidates": [
                        {"content": {"parts": [{"text": "My wages were withheld."}]}}
                    ]
                }
            )

        result = GeminiAIProvider(transport=fake_transport).translate(
            text="ደመወዜ ተይዟል",
            source_language="amh",
            target_language="eng",
        )

        prompt = captured["body"]["contents"][0]["parts"][0]["text"]
        self.assertIn("into English", prompt)
        self.assertIn("source language is Amharic", prompt)
        self.assertEqual(result.translated_text, "My wages were withheld.")
        self.assertEqual(result.provider, "gemini")

    def test_auto_language_is_preserved_for_gemini_audio_detection(self):
        captured = {}

        def fake_transport(request, timeout):
            captured["body"] = json.loads(request.data.decode("utf-8"))
            return _FakeHttpResponse(
                {"candidates": [{"content": {"parts": [{"text": "እርዳታ እፈልጋለሁ"}]}}]}
            )

        service = AudioTranscriptionService(
            provider=GeminiAIProvider(
                api_key="test-gemini-key-do-not-leak",
                transport=fake_transport,
            )
        )
        result = service.transcribe(
            uploaded_file=SimpleUploadedFile(
                "voice.webm", b"WEBM_BINARY_AUDIO_CONTENT_123", content_type="audio/webm"
            ),
            source_language="auto",
        )

        prompt = captured["body"]["contents"][0]["parts"][0]["text"]
        self.assertIn("Identify the spoken language", prompt)
        self.assertEqual(result["detectedLanguage"], "amh")

    def test_chat_requests_json_and_preserves_model_metadata(self):
        captured = {}

        def fake_transport(request, timeout):
            captured["body"] = json.loads(request.data.decode("utf-8"))
            return _FakeHttpResponse(
                {"candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}]}
            )

        result = GeminiAIProvider(transport=fake_transport).chat(message="Return JSON")

        self.assertEqual(
            captured["body"]["generationConfig"]["responseMimeType"],
            "application/json",
        )
        self.assertEqual(result.content, '{"ok": true}')
        self.assertEqual(result.model, "gemini-test-model")
        self.assertEqual(result.provider, "gemini")

    def test_factory_rejects_missing_gemini_key(self):
        with override_settings(GEMINI_API_KEY=""):
            with self.assertRaises(AIConfigurationError):
                get_ai_provider()


@override_settings(
    AI_PROVIDER="gemini",
    GEMINI_API_KEY="test-gemini-key-do-not-leak",
)
class GeminiWorkflowApiTests(TestCase):
    def test_ai_status_never_exposes_gemini_api_key(self):
        response = self.client.get(reverse("api-ai-status"))
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["provider"], "gemini")
        self.assertTrue(body["configured"])
        self.assertNotIn(
            "test-gemini-key-do-not-leak",
            response.content.decode("utf-8"),
        )


@override_settings(AI_PROVIDER="hasab", HASAB_API_KEY="test-secret-key-do-not-leak")
class AiWorkflowApiTests(TestCase):
    def test_ai_status_never_exposes_api_key(self):
        response = self.client.get(reverse("api-ai-status"))
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["provider"], "hasab")
        self.assertTrue(body["configured"])
        self.assertNotIn("test-secret-key-do-not-leak", response.content.decode("utf-8"))

    def test_english_text_analysis_with_mocked_hasab(self):
        def fake_transport(req, timeout):
            if req.full_url.endswith("/v1/translate"):
                return _FakeHttpResponse(
                    {"data": {"translation": {"translated_text": "amharic"}}}
                )
            return _FakeHttpResponse(
                {
                    "content": json.dumps(
                        {
                            "situationSummary": "Wages were withheld by a supervisor.",
                            "identifiedNeeds": ["unpaid wages", "legal rights"],
                            "suggestedCategories": [
                                {
                                    "categoryId": "worker_rights_exploitation_support",
                                    "categoryName": "Wrong AI Name",
                                    "reason": "Employer withheld earned wages.",
                                    "confidence": 0.91,
                                },
                                {
                                    "categoryId": "legal_assistance",
                                    "categoryName": "Legal assistance",
                                    "reason": "Clarifies workplace wage rights.",
                                    "confidence": 0.72,
                                },
                                {
                                    "categoryId": "invented_hallucinated_category",
                                    "categoryName": "Fake Category",
                                    "reason": "Should be stripped.",
                                    "confidence": 0.99,
                                },
                            ],
                            "riskLevel": "medium",
                            "safetyGuidance": "Review options safely.",
                            "response": "Support options for worker rights and legal info may help.",
                            "requiresClarification": False,
                            "clarificationQuestion": "",
                        }
                    )
                }
            )

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_transport):
            res = self.client.post(
                reverse("api-ai-analyze"),
                {
                    "text": "My supervisor has not paid my salary for two months.",
                    "language": "eng",
                    "preferred_response_language": "eng",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )

        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["detectedLanguage"], "eng")
        self.assertEqual(data["responseLanguage"], "eng")
        ids = [item["categoryId"] for item in data["suggestedCategories"]]
        self.assertEqual(
            ids, ["worker_rights_exploitation_support", "legal_assistance"]
        )
        # Canonical name from backend truth overrides AI-modified name
        self.assertEqual(
            data["suggestedCategories"][0]["categoryName"],
            "Worker rights / exploitation support",
        )
        self.assertTrue(data["suggestedCategories"][0]["isPrimary"])
        self.assertFalse(data["suggestedCategories"][1]["isPrimary"])
        self.assertNotIn("invented_hallucinated_category", ids)

    def test_amharic_text_analysis_and_language_response(self):
        amharic_input = "ሐኪም ማየት እፈልጋለሁ፤ በስራ ቦታ ተጎድቻለሁ።"

        def fake_transport(req, timeout):
            if req.full_url.endswith("/v1/translate"):
                return _FakeHttpResponse(
                    {
                        "data": {
                            "translation": {
                                "source_language": "amh",
                                "target_language": "eng",
                                "translated_text": "I want to see a doctor; I was hurt at work.",
                            }
                        }
                    }
                )
            return _FakeHttpResponse(
                {
                    "content": json.dumps(
                        {
                            "situationSummary": "Workplace injury requiring medical evaluation.",
                            "identifiedNeeds": ["medical care"],
                            "suggestedCategories": [
                                {
                                    "categoryId": "medical_care",
                                    "reason": "Physical injury at work needs medical care.",
                                    "confidence": 0.94,
                                }
                            ],
                            "riskLevel": "medium",
                            "safetyGuidance": "ይህ መረጃ የህክምና ምርመራ አይተካም።",
                            "response": "የህክምና ድጋፍ አማራጮችን መመልከት ይችላሉ።",
                            "requiresClarification": False,
                            "clarificationQuestion": "",
                        },
                        ensure_ascii=False,
                    )
                }
            )

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_transport):
            res = self.client.post(
                reverse("api-ai-analyze"),
                {
                    "text": amharic_input,
                    "language": "auto",
                    "preferred_response_language": "amh",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )

        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["originalText"], amharic_input)
        self.assertEqual(data["detectedLanguage"], "amh")
        self.assertEqual(data["responseLanguage"], "amh")
        self.assertEqual(
            data["translatedText"], "I want to see a doctor; I was hurt at work."
        )
        self.assertEqual(data["support_needs"], ["medical_care"])

    def test_mixed_language_input_detection_and_preservation(self):
        mixed_text = "My supervisor በጣም ያስፈራራኛል and withheld my salary."

        def fake_transport(req, timeout):
            if req.full_url.endswith("/v1/translate"):
                return _FakeHttpResponse(
                    {
                        "data": {
                            "translation": {
                                "translated_text": "My supervisor threatens me a lot and withheld my salary."
                            }
                        }
                    }
                )
            return _FakeHttpResponse(
                {
                    "content": json.dumps(
                        {
                            "situationSummary": "Supervisor threats and withheld wages.",
                            "identifiedNeeds": ["safety", "worker rights"],
                            "suggestedCategories": [
                                {
                                    "categoryId": "immediate_safety",
                                    "reason": "Active threats reported.",
                                    "confidence": 0.88,
                                },
                                {
                                    "categoryId": "worker_rights_exploitation_support",
                                    "reason": "Salary withheld.",
                                    "confidence": 0.82,
                                },
                            ],
                            "riskLevel": "urgent",
                            "safetyGuidance": "Prioritize your safety first.",
                            "response": "Please review safety options first.",
                            "requiresClarification": False,
                        }
                    )
                }
            )

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_transport):
            res = self.client.post(
                reverse("api-ai-analyze"),
                {
                    "text": mixed_text,
                    "language": "mixed",
                    "preferred_response_language": "eng",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )

        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["originalText"], mixed_text)
        self.assertEqual(data["detectedLanguage"], "mixed")
        self.assertEqual(data["riskLevel"], "urgent")
        self.assertIn("immediate_safety", data["support_needs"])

    def test_audio_transcription_endpoint(self):
        captured = {}

        def fake_transport(req, timeout):
            captured["body"] = req.data
            return _FakeHttpResponse(
                {
                    "status": "success",
                    "data": {
                        "transcription": "ደመወዜ አልተከፈለም",
                        "source_language": "amh",
                    },
                }
            )

        audio_file = SimpleUploadedFile(
            "voice.webm",
            b"WEBM_BINARY_AUDIO_CONTENT_123456",
            content_type="audio/webm",
        )
        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_transport):
            res = self.client.post(
                reverse("api-ai-transcribe"),
                {
                    "audio": audio_file,
                    "source_language": "amh",
                    "consent_to_ai_processing": "true",
                },
            )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn(b'name="source_language"\r\n\r\namh', captured["body"])
        self.assertEqual(data["transcription"], "ደመወዜ አልተከፈለም")
        self.assertEqual(data["detectedLanguage"], "amh")
        self.assertTrue(data["editable"])

    def test_malformed_and_empty_audio_uploads_rejected(self):
        empty_audio = SimpleUploadedFile("empty.wav", b"", content_type="audio/wav")
        res_empty = self.client.post(
            reverse("api-ai-transcribe"),
            {"audio": empty_audio, "consent_to_ai_processing": "true"},
        )
        self.assertIn(res_empty.status_code, (400, 422))

        bad_ext = SimpleUploadedFile(
            "script.txt", b"not an audio file at all", content_type="text/plain"
        )
        res_bad = self.client.post(
            reverse("api-ai-transcribe"),
            {"audio": bad_ext, "consent_to_ai_processing": "true"},
        )
        self.assertEqual(res_bad.status_code, 422)
        self.assertEqual(res_bad.json()["error"], "unsupported_audio")

    def test_translation_endpoint_and_failure_preserves_original_text(self):
        def fake_ok(req, timeout):
            return _FakeHttpResponse(
                {
                    "status": "success",
                    "data": {
                        "translation": {
                            "source_language": "eng",
                            "target_language": "amh",
                            "translated_text": "እርዳታ እፈልጋለሁ",
                        }
                    },
                }
            )

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_ok):
            res = self.client.post(
                reverse("api-ai-translate"),
                {
                    "text": "I need help",
                    "source_language": "eng",
                    "target_language": "amh",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["translatedText"], "እርዳታ እፈልጋለሁ")

        def fake_down(req, timeout):
            raise _http_error(503)

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_down):
            res_err = self.client.post(
                reverse("api-ai-translate"),
                {
                    "text": "I need help",
                    "source_language": "eng",
                    "target_language": "amh",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )
        self.assertEqual(res_err.status_code, 503)
        self.assertEqual(res_err.json()["originalText"], "I need help")
        self.assertTrue(res_err.json()["manualFallbackAvailable"])

    def test_invalid_ai_response_triggers_safe_fallback_without_fabrication(self):
        def fake_garbled(req, timeout):
            if req.full_url.endswith("/v1/translate"):
                return _FakeHttpResponse({"data": {"translation": {"translated_text": "ok"}}})
            return _FakeHttpResponse({"content": "Sorry, I cannot output JSON today."})

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_garbled):
            res = self.client.post(
                reverse("api-analyze-support"),
                {
                    "language": "en",
                    "description": "I need help finding medical care.",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["providerAvailable"])
        self.assertTrue(data["fallbackUsed"])
        self.assertTrue(data["manual_fallback_available"])
        self.assertEqual(data["suggestedCategories"], [])
        self.assertEqual(data["originalText"], "I need help finding medical care.")

    def test_unsafe_ai_output_is_sanitized_and_urgent_situation_prioritized(self):
        def fake_unsafe(req, timeout):
            if req.full_url.endswith("/v1/translate"):
                return _FakeHttpResponse({"data": {"translation": {"translated_text": "ok"}}})
            return _FakeHttpResponse(
                {
                    "content": json.dumps(
                        {
                            "situationSummary": "User faces threats tonight.",
                            "identifiedNeeds": ["safety"],
                            "suggestedCategories": [
                                {
                                    "categoryId": "immediate_safety",
                                    "reason": "Reported threat tonight.",
                                    "confidence": 0.95,
                                }
                            ],
                            "riskLevel": "low",
                            "safetyGuidance": "I am a lawyer and you should confront the abuser now.",
                            "response": "As a doctor I guarantee this shelter is available.",
                            "requiresClarification": False,
                        }
                    )
                }
            )

        with patch("hear_me.ai.providers.hasab.urllib.request.urlopen", side_effect=fake_unsafe):
            res = self.client.post(
                reverse("api-ai-analyze"),
                {
                    "text": "Someone threatened to hurt me tonight.",
                    "language": "eng",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        # Safety service upgrades risk to urgent and strips harmful advice
        self.assertEqual(data["riskLevel"], "urgent")
        self.assertNotIn("confront the abuser", data["safetyGuidance"].lower())
        self.assertNotIn("as a doctor", data["response"].lower())
        self.assertIn("not an emergency", data["safetyGuidance"].lower())

    def test_provider_downtime_and_missing_key_do_not_crash(self):
        with override_settings(HASAB_API_KEY=""):
            res = self.client.post(
                reverse("api-ai-analyze"),
                {
                    "text": "I need help",
                    "consent_to_ai_processing": True,
                },
                content_type="application/json",
            )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.json()["error"], "ai_not_configured")
        self.assertEqual(res.json()["fallback"]["originalText"], "I need help")
        self.assertTrue(res.json()["manualFallbackAvailable"])

    def test_empty_input_rejected_cleanly(self):
        res = self.client.post(
            reverse("api-ai-analyze"),
            {"text": "   ", "consent_to_ai_processing": True},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_sensitive_user_text_not_logged_on_errors(self):
        sensitive_phrase = "CONFIDENTIAL_SURVIVOR_PHRASE_DO_NOT_LOG"

        def fake_down(req, timeout):
            raise _http_error(500)

        with self.assertLogs("hear_me.ai", level="WARNING") as captured_logs:
            with patch(
                "hear_me.ai.providers.hasab.urllib.request.urlopen",
                side_effect=fake_down,
            ):
                self.client.post(
                    reverse("api-ai-analyze"),
                    {
                        "text": sensitive_phrase,
                        "consent_to_ai_processing": True,
                    },
                    content_type="application/json",
                )

        joined_logs = "\n".join(captured_logs.output)
        self.assertNotIn(sensitive_phrase, joined_logs)
        self.assertNotIn("test-secret-key-do-not-leak", joined_logs)

    def test_complaint_domain_category_validation(self):
        service = CategoryRecommendationService()
        validated = service.validate_suggestions(
            [
                {
                    "categoryId": "unsafe_conditions",
                    "reason": "Machine lacks guard.",
                    "confidence": 0.85,
                },
                {
                    "categoryId": "medical_care",  # support-only ID, invalid for complaint domain
                    "reason": "Wrong domain.",
                    "confidence": 0.9,
                },
            ],
            domain="complaint",
        )
        self.assertEqual(len(validated), 1)
        self.assertEqual(validated[0]["categoryId"], "unsafe_conditions")
        self.assertEqual(validated[0]["categoryName"], "Unsafe working conditions")

    def test_safety_service_sanitizes_harmful_phrases(self):
        self.assertTrue(
            SafetyAssessmentService.contains_harmful_advice(
                "You should confront the abuser tonight."
            )
        )
        self.assertEqual(
            SafetyAssessmentService.sanitize_text("I am a lawyer and advise you."),
            "",
        )

    def test_orchestrator_empty_text_returns_clarification(self):
        orchestrator = ScenarioAnalysisOrchestrator()
        res = orchestrator.analyze_scenario(text="   ", preferred_language="eng")
        self.assertTrue(res["requiresClarification"])
        self.assertEqual(res["suggestedCategories"], [])
