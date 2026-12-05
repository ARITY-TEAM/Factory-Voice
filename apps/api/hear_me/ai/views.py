"""DRF API views for the Factory Reset AI subsystem."""

import logging

from django.conf import settings
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .exceptions import AIModuleError
from .providers import get_ai_provider
from .serializers import (
    AnalyzeSupportRequestSerializer,
    AudioTranscribeRequestSerializer,
    ScenarioAnalyzeRequestSerializer,
    TranslateRequestSerializer,
)
from .services import (
    AudioTranscriptionService,
    LanguageService,
    ScenarioAnalysisOrchestrator,
)

logger = logging.getLogger(__name__)


class AiAnalyzeThrottle(AnonRateThrottle):
    scope = "ai_analyze"


class AiTranscribeThrottle(AnonRateThrottle):
    scope = "ai_transcribe"


class AiTranslateThrottle(AnonRateThrottle):
    scope = "ai_translate"


def _error_payload(error: AIModuleError, *, extra: dict | None = None) -> dict:
    payload = {
        "error": error.code,
        "message": error.safe_message,
        "retryable": error.retryable,
        "manualFallbackAvailable": True,
    }
    if error.retry_after is not None:
        payload["retryAfter"] = error.retry_after
    if extra:
        payload.update(extra)
    return payload


class AiStatusView(APIView):
    """Non-sensitive AI capability readiness check (never leaks secrets)."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        provider_name = getattr(settings, "AI_PROVIDER", "mock")
        configured = False
        try:
            provider = get_ai_provider(provider_name)
            configured = provider.is_configured()
        except AIModuleError:
            configured = False

        return Response(
            {
                "provider": provider_name,
                "configured": configured,
                "supportedLanguages": ["eng", "amh"],
                "supportedSpeechLanguages": ["amh", "eng", "orm", "tir"],
                "supportedAudioFormats": ["mp3", "wav", "m4a", "webm", "ogg"],
                "manualFallbackAvailable": True,
            }
        )


class AnalyzeSupportView(APIView):
    """Backwards-compatible support analysis endpoint with graceful fallback."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AiAnalyzeThrottle]

    def post(self, request):
        serializer = AnalyzeSupportRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        preferred = (
            data.get("preferred_response_language") or data.get("language") or "en"
        )
        orchestrator = ScenarioAnalysisOrchestrator()
        try:
            result = orchestrator.analyze_scenario(
                text=data["description"],
                preferred_language=preferred,
                domain=data.get("category_domain", "support"),
                include_translation=data.get("include_translation", True),
            )
        except AIModuleError as exc:
            logger.warning("AI analyze-support fallback triggered: code=%s", exc.code)
            result = orchestrator.build_unavailable_fallback(
                text=data["description"],
                preferred_language=preferred,
                error=exc,
            )
        except Exception:
            logger.warning("Unexpected error in analyze-support; returning fallback")
            result = orchestrator.build_unavailable_fallback(
                text=data["description"],
                preferred_language=preferred,
                error=None,
            )
        return Response(result)


class ScenarioAnalyzeView(APIView):
    """Dedicated AI situation understanding & category recommendation endpoint."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AiAnalyzeThrottle]
    parser_classes = [JSONParser]

    def post(self, request):
        serializer = ScenarioAnalyzeRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        preferred = data.get("preferred_response_language") or (
            data.get("language")
            if data.get("language") not in ("auto", "mixed", "")
            else None
        )
        orchestrator = ScenarioAnalysisOrchestrator()
        try:
            result = orchestrator.analyze_scenario(
                text=data["text"],
                preferred_language=preferred,
                domain=data.get("category_domain", "support"),
                include_translation=data.get("include_translation", True),
            )
            return Response(result)
        except AIModuleError as exc:
            logger.warning("AI scenario analyze error: code=%s", exc.code)
            fallback = orchestrator.build_unavailable_fallback(
                text=data["text"],
                preferred_language=preferred,
                error=exc,
            )
            return Response(
                _error_payload(exc, extra={"fallback": fallback}),
                status=exc.http_status,
            )
        except Exception:
            logger.warning("Unexpected error in /api/ai/analyze")
            err = AIModuleError()
            fallback = orchestrator.build_unavailable_fallback(
                text=data["text"],
                preferred_language=preferred,
                error=err,
            )
            return Response(
                _error_payload(err, extra={"fallback": fallback}),
                status=503,
            )


class AudioTranscribeView(APIView):
    """Speech-to-text endpoint converting supported audio via the configured provider."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AiTranscribeThrottle]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = AudioTranscribeRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        service = AudioTranscriptionService()
        try:
            result = service.transcribe(
                uploaded_file=data["audio"],
                source_language=data.get("source_language", "auto"),
            )
            return Response(result)
        except AIModuleError as exc:
            logger.warning("AI audio transcribe error: code=%s", exc.code)
            return Response(_error_payload(exc), status=exc.http_status)
        except Exception:
            logger.warning("Unexpected error in /api/ai/transcribe")
            return Response(_error_payload(AIModuleError()), status=503)


class TranslateView(APIView):
    """Text translation endpoint supporting Amharic <-> English."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AiTranslateThrottle]
    parser_classes = [JSONParser]

    def post(self, request):
        serializer = TranslateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        service = LanguageService()
        try:
            result = service.translate_text(
                text=data["text"],
                source_language=data.get("source_language"),
                target_language=data["target_language"],
            )
            return Response(result)
        except AIModuleError as exc:
            logger.warning("AI translate error: code=%s", exc.code)
            return Response(
                _error_payload(exc, extra={"originalText": data["text"]}),
                status=exc.http_status,
            )
        except Exception:
            logger.warning("Unexpected error in /api/ai/translate")
            return Response(
                _error_payload(AIModuleError(), extra={"originalText": data["text"]}),
                status=503,
            )
