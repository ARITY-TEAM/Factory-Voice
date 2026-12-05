"""Typed exceptions for the Factory Reset AI subsystem."""


class AIModuleError(Exception):
    """Base exception for AI subsystem failures."""

    code = "ai_error"
    http_status = 500
    retryable = False
    user_message = "AI assistance is currently unavailable. You can continue manually."

    def __init__(self, message=None, *, code=None, retryable=None, retry_after=None):
        super().__init__(message or self.user_message)
        if code is not None:
            self.code = code
        if retryable is not None:
            self.retryable = retryable
        self.retry_after = retry_after
        self.safe_message = message or self.user_message


class AIConfigurationError(AIModuleError):
    code = "ai_not_configured"
    http_status = 503
    retryable = False
    user_message = (
        "AI service is not configured right now. You can continue using manual options."
    )


class AIAuthenticationError(AIModuleError):
    code = "ai_auth_failed"
    http_status = 503
    retryable = False
    user_message = (
        "AI service credentials could not be verified. You can continue manually."
    )


class AIRateLimitError(AIModuleError):
    code = "ai_rate_limited"
    http_status = 429
    retryable = True
    user_message = (
        "The AI service is busy right now. Please wait a moment and retry, or continue manually."
    )


class AITimeoutError(AIModuleError):
    code = "ai_timeout"
    http_status = 504
    retryable = True
    user_message = (
        "The AI service took too long to respond. You can retry or continue manually."
    )


class AIProviderUnavailableError(AIModuleError):
    code = "ai_provider_unavailable"
    http_status = 503
    retryable = True
    user_message = (
        "The AI service is temporarily unavailable. Your text is preserved and you can retry or continue manually."
    )


class AIInsufficientTokensError(AIModuleError):
    code = "insufficient_tokens"
    http_status = 402
    retryable = False
    user_message = (
        "Speech-to-text could not run because the AI provider token balance is insufficient. You can type your report manually."
    )


class AIInvalidResponseError(AIModuleError):
    code = "ai_invalid_response"
    http_status = 502
    retryable = True
    user_message = (
        "The AI service returned an unexpected response. You can retry or choose categories manually."
    )


class AIInputValidationError(AIModuleError):
    code = "ai_invalid_input"
    http_status = 400
    retryable = False
    user_message = "Please check your input and try again."


class AIUnsupportedAudioError(AIInputValidationError):
    code = "unsupported_audio"
    http_status = 422
    retryable = False
    user_message = (
        "This audio recording could not be processed. Use MP3, WAV, M4A, WebM, or OGG audio, or type your message."
    )
