import type {
  AiCategoryDomain,
  AiErrorResponse,
  AiLanguageCode,
  AiScenarioAnalysisResponse,
  AiStatusResponse,
  AudioTranscribeResponse,
  TranslateTextResponse,
} from "@hear-me/shared";

import { API_BASE_URL } from "./config";

const DEFAULT_TIMEOUT_MS = 20000;
const AUDIO_TRANSCRIPTION_TIMEOUT_MS = 60000;

export class AiApiClientError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  readonly fallback?: AiScenarioAnalysisResponse;

  constructor(
    message: string,
    options?: {
      code?: string;
      retryable?: boolean;
      fallback?: AiScenarioAnalysisResponse;
    },
  ) {
    super(message);
    this.name = "AiApiClientError";
    this.code = options?.code ?? "ai_unavailable";
    this.retryable = options?.retryable ?? true;
    this.fallback = options?.fallback;
  }
}

async function parseError(response: Response): Promise<AiApiClientError> {
  try {
    const data = (await response.json()) as Partial<AiErrorResponse> & {
      detail?: string;
      non_field_errors?: string[];
    };
    const message =
      data.message ||
      data.detail ||
      data.non_field_errors?.[0] ||
      "AI service is temporarily unavailable. Your input is preserved and you can continue manually.";
    return new AiApiClientError(message, {
      code: data.error || `http_${response.status}`,
      retryable: data.retryable ?? response.status >= 500,
      fallback: data.fallback,
    });
  } catch {
    return new AiApiClientError(
      "AI service is temporarily unavailable. Your input is preserved and you can continue manually.",
    );
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AiApiClientError(
        "The AI request timed out. Your input is preserved—you can retry or continue manually.",
        { code: "ai_timeout", retryable: true },
      );
    }
    throw new AiApiClientError(
      "Could not reach the AI service. Your input is preserved—you can retry or continue manually.",
      { code: "network_error", retryable: true },
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function getAiStatus(): Promise<AiStatusResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/ai/status`, {
    method: "GET",
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as AiStatusResponse;
}

export async function transcribeVoiceInput(params: {
  audioBlob: Blob;
  filename: string;
  sourceLanguage: AiLanguageCode;
  consent: boolean;
}): Promise<AudioTranscribeResponse> {
  const formData = new FormData();
  formData.append("audio", params.audioBlob, params.filename);
  formData.append("source_language", params.sourceLanguage);
  formData.append("consent_to_ai_processing", params.consent ? "true" : "false");

  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/ai/transcribe`,
    {
      method: "POST",
      body: formData,
    },
    AUDIO_TRANSCRIPTION_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as AudioTranscribeResponse;
}

export async function translateScenarioText(params: {
  text: string;
  sourceLanguage?: AiLanguageCode;
  targetLanguage: "eng" | "amh";
  consent: boolean;
}): Promise<TranslateTextResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/ai/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: params.text,
      source_language: params.sourceLanguage ?? "auto",
      target_language: params.targetLanguage,
      consent_to_ai_processing: params.consent,
    }),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as TranslateTextResponse;
}

export async function analyzeScenarioWithAi(params: {
  text: string;
  preferredLanguage: "eng" | "amh";
  categoryDomain: AiCategoryDomain;
  consent: boolean;
}): Promise<AiScenarioAnalysisResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/ai/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: params.text,
      language: params.preferredLanguage,
      preferred_response_language: params.preferredLanguage,
      category_domain: params.categoryDomain,
      include_translation: true,
      consent_to_ai_processing: params.consent,
    }),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as AiScenarioAnalysisResponse;
}
