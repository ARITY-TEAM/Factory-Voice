"""Provider-agnostic interface for external or mock AI capabilities."""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class TranscriptionResult:
    text: str
    detected_language: Optional[str] = None
    provider: str = ""


@dataclass(frozen=True)
class TranslationResult:
    translated_text: str
    source_language: Optional[str] = None
    target_language: str = "eng"
    provider: str = ""


@dataclass(frozen=True)
class ChatResult:
    content: str
    model: str = ""
    provider: str = ""


class AIProvider(ABC):
    """Abstract base class for Hasab, Gemini, Mock, and future providers."""

    provider_name: str = "base"

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if the provider has the configuration required to execute calls."""

    @abstractmethod
    def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        source_language: Optional[str] = None,
    ) -> TranscriptionResult:
        """Convert spoken audio into text."""

    @abstractmethod
    def translate(
        self,
        *,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> TranslationResult:
        """Translate text between supported languages."""

    @abstractmethod
    def chat(
        self,
        *,
        message: str,
        temperature: float = 0.2,
        max_tokens: int = 900,
    ) -> ChatResult:
        """Send a prompt/message to the conversational model and return text content."""
