"""Audio validation and speech-to-text transcription service."""

from pathlib import Path
from typing import Optional

from django.conf import settings

from ..exceptions import AIUnsupportedAudioError
from ..providers import AIProvider, get_ai_provider
from .language import detect_language, normalize_language_code

ALLOWED_EXTENSIONS = {".mp3", ".wav", ".m4a", ".webm", ".ogg"}
ALLOWED_CONTENT_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/webm",
    "video/webm",
    "audio/ogg",
    "application/ogg",
}
EXTENSION_MIME_FALLBACK = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".webm": "audio/webm",
    ".ogg": "audio/ogg",
}


class AudioTranscriptionService:
    """Validates audio uploads and transcribes via the configured AI provider."""

    def __init__(self, provider: Optional[AIProvider] = None):
        self._provider = provider

    def _get_provider(self) -> AIProvider:
        return self._provider or get_ai_provider()

    def validate_audio_file(self, uploaded_file) -> tuple[bytes, str, str]:
        if uploaded_file is None:
            raise AIUnsupportedAudioError("No audio file was provided.")

        filename = Path(getattr(uploaded_file, "name", "") or "recording.webm").name
        ext = Path(filename).suffix.lower()
        raw_content_type = (
            (getattr(uploaded_file, "content_type", "") or "")
            .split(";")[0]
            .strip()
            .lower()
        )

        if ext and ext not in ALLOWED_EXTENSIONS:
            raise AIUnsupportedAudioError(
                f"Unsupported audio format '{ext}'. Allowed formats: MP3, WAV, M4A, WebM, OGG."
            )

        if raw_content_type and raw_content_type != "application/octet-stream":
            if raw_content_type not in ALLOWED_CONTENT_TYPES:
                raise AIUnsupportedAudioError(
                    "Unsupported audio MIME type. Allowed formats: MP3, WAV, M4A, WebM, OGG."
                )

        if not ext and not raw_content_type:
            raise AIUnsupportedAudioError(
                "Could not determine audio format. Use MP3, WAV, M4A, WebM, or OGG."
            )

        max_bytes = int(getattr(settings, "AI_MAX_AUDIO_BYTES", 10 * 1024 * 1024))
        audio_bytes = uploaded_file.read()
        if not audio_bytes or len(audio_bytes) < 16:
            raise AIUnsupportedAudioError(
                "The recorded audio appears empty. Please record again or type your situation."
            )
        if len(audio_bytes) > max_bytes:
            raise AIUnsupportedAudioError(
                "The audio recording exceeds the maximum allowed size (10 MB)."
            )

        content_type = (
            raw_content_type
            if raw_content_type in ALLOWED_CONTENT_TYPES
            else EXTENSION_MIME_FALLBACK.get(ext, "audio/webm")
        )
        if not ext:
            filename = f"recording{self._ext_for_mime(content_type)}"

        return audio_bytes, filename, content_type

    @staticmethod
    def _ext_for_mime(mime_type: str) -> str:
        for ext, mapped_mime in EXTENSION_MIME_FALLBACK.items():
            if mapped_mime == mime_type:
                return ext
        return ".webm"

    def transcribe(
        self,
        *,
        uploaded_file,
        source_language: Optional[str] = None,
    ) -> dict:
        audio_bytes, filename, content_type = self.validate_audio_file(uploaded_file)

        normalized_lang = "auto"
        if source_language and source_language not in ("auto", "mixed"):
            candidate = normalize_language_code(source_language, default="")
            if candidate in ("eng", "amh", "orm", "tir"):
                normalized_lang = candidate

        provider = self._get_provider()
        result = provider.transcribe_audio(
            audio_bytes=audio_bytes,
            filename=filename,
            content_type=content_type,
            source_language=normalized_lang,
        )

        detected = result.detected_language
        if detected:
            detected = normalize_language_code(detected, default="")
        if detected not in ("eng", "amh", "orm", "tir", "mixed"):
            detected = normalized_lang if normalized_lang in ("orm", "tir") else detect_language(result.text)

        return {
            "transcription": result.text,
            "detectedLanguage": detected,
            "provider": result.provider,
            "editable": True,
        }
