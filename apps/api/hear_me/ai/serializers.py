"""DRF request serializers for Factory Reset AI endpoints."""

from rest_framework import serializers

SUPPORTED_LANGUAGE_CHOICES = (
    "en",
    "am",
    "om",
    "ti",
    "eng",
    "amh",
    "orm",
    "tir",
    "auto",
    "mixed",
)
TARGET_LANGUAGE_CHOICES = ("en", "am", "eng", "amh")
CATEGORY_DOMAIN_CHOICES = ("support", "complaint")


class AnalyzeSupportRequestSerializer(serializers.Serializer):
    language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, default="en"
    )
    preferred_response_language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, allow_blank=True
    )
    description = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    category_domain = serializers.ChoiceField(
        choices=CATEGORY_DOMAIN_CHOICES, required=False, default="support"
    )
    include_translation = serializers.BooleanField(required=False, default=True)
    consent_to_ai_processing = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        description = (attrs.get("description") or "").strip()
        consent = attrs.get("consent_to_ai_processing", False)
        if description and not consent:
            raise serializers.ValidationError(
                "Explicit consent is required before analyzing text."
            )
        attrs["description"] = description
        return attrs


class ScenarioAnalyzeRequestSerializer(serializers.Serializer):
    text = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    description = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, default="auto"
    )
    preferred_response_language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, allow_blank=True
    )
    category_domain = serializers.ChoiceField(
        choices=CATEGORY_DOMAIN_CHOICES, required=False, default="support"
    )
    include_translation = serializers.BooleanField(required=False, default=True)
    consent_to_ai_processing = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        text = (attrs.get("text") or attrs.get("description") or "").strip()
        if not text:
            raise serializers.ValidationError(
                {"text": "Please provide a description of your situation."}
            )
        if not attrs.get("consent_to_ai_processing", False):
            raise serializers.ValidationError(
                "Explicit consent is required before analyzing text."
            )
        attrs["text"] = text
        return attrs


class AudioTranscribeRequestSerializer(serializers.Serializer):
    audio = serializers.FileField(required=True)
    source_language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, default="auto"
    )
    consent_to_ai_processing = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        if not attrs.get("consent_to_ai_processing", False):
            raise serializers.ValidationError(
                "Explicit consent is required before transcribing audio."
            )
        return attrs


class TranslateRequestSerializer(serializers.Serializer):
    text = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=2000,
    )
    source_language = serializers.ChoiceField(
        choices=SUPPORTED_LANGUAGE_CHOICES, required=False, default="auto"
    )
    target_language = serializers.ChoiceField(
        choices=TARGET_LANGUAGE_CHOICES, required=True
    )
    consent_to_ai_processing = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        cleaned = (attrs.get("text") or "").strip()
        if not cleaned:
            raise serializers.ValidationError(
                {"text": "Text to translate cannot be empty."}
            )
        if not attrs.get("consent_to_ai_processing", False):
            raise serializers.ValidationError(
                "Explicit consent is required before translating text."
            )
        attrs["text"] = cleaned
        return attrs
