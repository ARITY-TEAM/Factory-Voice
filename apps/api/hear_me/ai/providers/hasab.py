"""Hasab AI provider adapter implementing the official Hasab REST API."""

import json
import logging
import socket
import time
import urllib.error
import urllib.request
import uuid
from typing import Callable, Optional

from django.conf import settings

from ..exceptions import (
    AIAuthenticationError,
    AIConfigurationError,
    AIInputValidationError,
    AIInsufficientTokensError,
    AIInvalidResponseError,
    AIProviderUnavailableError,
    AIRateLimitError,
    AITimeoutError,
)
from .base import AIProvider, ChatResult, TranscriptionResult, TranslationResult

logger = logging.getLogger(__name__)

DEFAULT_BASE_URL = "https://api.hasab.ai/api"
RETRYABLE_STATUS_CODES = {429, 502, 503, 504}
# Hasab sits behind Cloudflare, which rejects the default Python-urllib
# signature with HTTP 403 (error 1010). Always send an explicit client name.
USER_AGENT = "FactoryVoice/1.0"


def _encode_multipart_formdata(
    fields: dict[str, str],
    file_field: str,
    filename: str,
    content_type: str,
    file_bytes: bytes,
) -> tuple[bytes, str]:
    """Encode multipart/form-data payload using stdlib only."""
    boundary = f"----FactoryResetBoundary{uuid.uuid4().hex}"
    chunks: list[bytes] = []

    for name, value in fields.items():
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(
            f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8")
        )
        chunks.append(f"{value}\r\n".encode("utf-8"))

    safe_filename = filename.replace('"', "").replace("\r", "").replace("\n", "")
    chunks.append(f"--{boundary}\r\n".encode("utf-8"))
    chunks.append(
        (
            f'Content-Disposition: form-data; name="{file_field}"; '
            f'filename="{safe_filename}"\r\n'
        ).encode("utf-8")
    )
    chunks.append(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
    chunks.append(file_bytes)
    chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode("utf-8"))

    body = b"".join(chunks)
    header_type = f"multipart/form-data; boundary={boundary}"
    return body, header_type


def _default_transport(request: urllib.request.Request, timeout: float):
    return urllib.request.urlopen(request, timeout=timeout)


class HasabAIProvider(AIProvider):
    """Adapter for Hasab AI (https://api.hasab.ai/api)."""

    provider_name = "hasab"

    def __init__(
        self,
        *,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        chat_model: Optional[str] = None,
        timeout_seconds: Optional[float] = None,
        max_retries: Optional[int] = None,
        transport: Optional[Callable] = None,
        sleep_fn: Optional[Callable[[float], None]] = None,
    ):
        self.api_key = (
            api_key if api_key is not None else getattr(settings, "HASAB_API_KEY", "")
        ).strip()
        self.base_url = (
            base_url
            if base_url is not None
            else getattr(settings, "HASAB_API_BASE_URL", DEFAULT_BASE_URL)
        ).rstrip("/")
        self.chat_model = (
            chat_model
            if chat_model is not None
            else getattr(settings, "HASAB_CHAT_MODEL", "hasab-1-main")
        ).strip() or "hasab-1-main"
        self.timeout_seconds = float(
            timeout_seconds
            if timeout_seconds is not None
            else getattr(settings, "HASAB_TIMEOUT_SECONDS", 15.0)
        )
        self.max_retries = max(
            0,
            int(
                max_retries
                if max_retries is not None
                else getattr(settings, "HASAB_MAX_RETRIES", 2)
            ),
        )
        self._transport = transport or _default_transport
        self._sleep = sleep_fn or time.sleep

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _require_key(self) -> None:
        if not self.api_key:
            raise AIConfigurationError(
                "HASAB_API_KEY is not configured on the server."
            )

    def _parse_retry_after(self, headers) -> Optional[int]:
        if not headers:
            return None
        raw = headers.get("Retry-After")
        if raw and str(raw).isdigit():
            return int(raw)
        return None

    def _map_http_error(
        self, status_code: int, body_text: str, headers=None
    ) -> Exception:
        if status_code in (401, 403):
            return AIAuthenticationError()
        if status_code == 402:
            return AIInsufficientTokensError()
        if status_code == 422:
            return AIInputValidationError(
                "The AI provider could not process this request. You can continue manually."
            )
        if status_code == 429:
            return AIRateLimitError(retry_after=self._parse_retry_after(headers))
        if status_code >= 500:
            return AIProviderUnavailableError()
        return AIProviderUnavailableError(
            f"AI provider request failed with status {status_code}."
        )

    def _request_json(
        self,
        *,
        path: str,
        body: bytes,
        content_type: str,
        retry_transient: bool = True,
    ) -> dict:
        self._require_key()
        url = f"{self.base_url}{path}"
        attempts = (self.max_retries + 1) if retry_transient else 1
        last_error: Optional[Exception] = None

        for attempt in range(attempts):
            req = urllib.request.Request(
                url,
                data=body,
                method="POST",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Accept": "application/json",
                    "Content-Type": content_type,
                    "User-Agent": USER_AGENT,
                },
            )
            try:
                with self._transport(req, self.timeout_seconds) as resp:
                    raw = resp.read()
                decoded = raw.decode("utf-8") if isinstance(raw, (bytes, bytearray)) else str(raw)
                parsed = json.loads(decoded) if decoded else {}
                if not isinstance(parsed, dict):
                    raise AIInvalidResponseError(
                        "Hasab AI returned a non-object JSON payload."
                    )
                return parsed
            except urllib.error.HTTPError as exc:
                status_code = exc.code
                try:
                    err_body = exc.read().decode("utf-8", errors="replace")
                except Exception:
                    err_body = ""
                mapped = self._map_http_error(status_code, err_body, exc.headers)
                last_error = mapped
                logger.warning(
                    "Hasab API HTTP error on %s: status=%s attempt=%s/%s",
                    path,
                    status_code,
                    attempt + 1,
                    attempts,
                )
                if (
                    retry_transient
                    and status_code in RETRYABLE_STATUS_CODES
                    and attempt + 1 < attempts
                ):
                    backoff = min(2.0 * (2**attempt), 8.0)
                    retry_after = getattr(mapped, "retry_after", None)
                    if retry_after and retry_after <= 5:
                        backoff = float(retry_after)
                    self._sleep(backoff)
                    continue
                raise mapped from exc
            except (TimeoutError, socket.timeout) as exc:
                logger.warning("Hasab API request timed out on %s", path)
                raise AITimeoutError() from exc
            except urllib.error.URLError as exc:
                if isinstance(exc.reason, (TimeoutError, socket.timeout)):
                    logger.warning("Hasab API connection timed out on %s", path)
                    raise AITimeoutError() from exc
                logger.warning("Hasab API network failure on %s", path)
                last_error = AIProviderUnavailableError()
                if retry_transient and attempt + 1 < attempts:
                    self._sleep(min(1.0 * (2**attempt), 4.0))
                    continue
                raise last_error from exc
            except (json.JSONDecodeError, UnicodeDecodeError) as exc:
                logger.warning("Hasab API invalid JSON response on %s", path)
                raise AIInvalidResponseError() from exc

        if last_error:
            raise last_error
        raise AIProviderUnavailableError()

    def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        source_language: Optional[str] = None,
    ) -> TranscriptionResult:
        explicit_lang = (
            source_language
            if source_language in ("amh", "eng", "orm", "tir")
            else "eng"
        )
        fields: dict[str, str] = {
            "source_language": explicit_lang,
            "timestamp": "false",
            "translate": "false",
            "summarize": "false",
            "diarize": "false",
        }

        body, multipart_header = _encode_multipart_formdata(
            fields=fields,
            file_field="audio",
            filename=filename,
            content_type=content_type,
            file_bytes=audio_bytes,
        )
        # Do not retry large multipart audio uploads blindly on 5xx if already sent;
        # only retry on explicit 429/503 if configured? Keep retries off for upload_audio
        # or limit carefully. Using retry_transient=False avoids duplicate upload charges.
        payload = self._request_json(
            path="/v1/upload-audio",
            body=body,
            content_type=multipart_header,
            retry_transient=False,
        )

        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        transcription = (
            data.get("transcription")
            or payload.get("transcription")
            or data.get("text")
            or ""
        )
        if not isinstance(transcription, str) or not transcription.strip():
            raise AIInvalidResponseError(
                "Transcription response did not include transcribed text."
            )

        detected = (
            data.get("source_language")
            or data.get("language")
            or source_language
        )
        return TranscriptionResult(
            text=transcription.strip(),
            detected_language=detected if isinstance(detected, str) else None,
            provider=self.provider_name,
        )

    def translate(
        self,
        *,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> TranslationResult:
        request_payload: dict[str, str] = {
            "text": text,
            "target_language": target_language,
        }
        if source_language in ("amh", "eng"):
            request_payload["source_language"] = source_language

        body = json.dumps(request_payload).encode("utf-8")
        payload = self._request_json(
            path="/v1/translate",
            body=body,
            content_type="application/json",
            retry_transient=True,
        )

        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        translation_obj = (
            data.get("translation")
            if isinstance(data.get("translation"), dict)
            else {}
        )
        translated_text = (
            translation_obj.get("translated_text")
            or data.get("translated_text")
            or payload.get("translated_text")
            or ""
        )
        if not isinstance(translated_text, str) or not translated_text.strip():
            raise AIInvalidResponseError(
                "Translation response did not include translated_text."
            )

        resolved_source = (
            translation_obj.get("source_language")
            or source_language
        )
        resolved_target = (
            translation_obj.get("target_language")
            or target_language
        )
        return TranslationResult(
            translated_text=translated_text.strip(),
            source_language=resolved_source if isinstance(resolved_source, str) else None,
            target_language=str(resolved_target),
            provider=self.provider_name,
        )

    def chat(
        self,
        *,
        message: str,
        temperature: float = 0.2,
        max_tokens: int = 900,
    ) -> ChatResult:
        clamped_temp = max(0.0, min(2.0, float(temperature)))
        clamped_tokens = max(1, min(1024, int(max_tokens)))
        request_payload = {
            "message": message,
            "model": self.chat_model,
            "temperature": clamped_temp,
            "max_tokens": clamped_tokens,
        }
        body = json.dumps(request_payload).encode("utf-8")
        payload = self._request_json(
            path="/v1/chat",
            body=body,
            content_type="application/json",
            retry_transient=True,
        )

        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        message_obj = payload.get("message")
        if isinstance(message_obj, dict):
            content = message_obj.get("content")
        else:
            content = payload.get("content")
        content = content or payload.get("response") or data.get("content") or ""
        if not isinstance(content, str) or not content.strip():
            raise AIInvalidResponseError(
                "Chat response did not include assistant content."
            )

        return ChatResult(
            content=content.strip(),
            model=self.chat_model,
            provider=self.provider_name,
        )
