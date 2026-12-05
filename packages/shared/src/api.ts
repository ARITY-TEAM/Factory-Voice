import type { SupportCategoryId } from "./categories";

export type LanguageCode = "en" | "am";
export type AiLanguageCode =
  | "eng"
  | "amh"
  | "orm"
  | "tir"
  | "en"
  | "am"
  | "auto"
  | "mixed";
export type AiRiskLevel = "low" | "medium" | "high" | "urgent";
export type AiCategoryDomain = "support" | "complaint";

export type VerificationStatus =
  | "verified"
  | "needs_verification"
  | "demo_only"
  | "disabled";

export interface SuggestedCategoryItem {
  categoryId: string;
  categoryName: string;
  reason: string;
  confidence: number | null;
  isPrimary?: boolean;
}

export interface AnalyzeSupportRequest {
  language: AiLanguageCode;
  preferred_response_language?: AiLanguageCode;
  description: string;
  category_domain?: AiCategoryDomain;
  include_translation?: boolean;
  consent_to_ai_processing: boolean;
}

export interface AiScenarioAnalysisResponse {
  originalText: string;
  detectedLanguage: "eng" | "amh" | "mixed" | string;
  translatedText: string;
  responseLanguage: "eng" | "amh";
  situationSummary: string;
  identifiedNeeds: string[];
  suggestedCategories: SuggestedCategoryItem[];
  riskLevel: AiRiskLevel;
  safetyGuidance: string;
  response: string;
  requiresClarification: boolean;
  clarificationQuestion?: string;
  provider: string;
  providerAvailable: boolean;
  fallbackUsed: boolean;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
  // Backwards-compatible fields
  support_needs: SupportCategoryId[];
  urgency_indicators: string[];
  barriers: string[];
  suggested_next_steps: string[];
  requires_user_confirmation: boolean;
  manual_fallback_available: boolean;
}

export interface AnalyzeSupportResponse extends AiScenarioAnalysisResponse {}

export interface AudioTranscribeResponse {
  transcription: string;
  detectedLanguage: "eng" | "amh" | "mixed" | string;
  provider: string;
  editable: boolean;
}

export interface TranslateTextRequest {
  text: string;
  source_language?: AiLanguageCode;
  target_language: "eng" | "amh" | "en" | "am";
  consent_to_ai_processing: boolean;
}

export interface TranslateTextResponse {
  originalText: string;
  sourceLanguage: string;
  targetLanguage: "eng" | "amh";
  translatedText: string;
  provider: string;
  translationSkipped: boolean;
}

export interface AiStatusResponse {
  provider: string;
  configured: boolean;
  supportedLanguages: string[];
  supportedAudioFormats: string[];
  manualFallbackAvailable: boolean;
}

export interface AiErrorResponse {
  error: string;
  message: string;
  retryable: boolean;
  manualFallbackAvailable: boolean;
  retryAfter?: number;
  fallback?: AiScenarioAnalysisResponse;
}

export interface Resource {
  id: number;
  name: string;
  category: SupportCategoryId;
  region: string;
  service_coverage: string;
  contact_method: string;
  eligibility: string;
  operating_hours: string;
  verification_status: VerificationStatus;
  last_verified: string | null;
  source: string;
  is_active: boolean;
}

export interface CategoryResponse {
  id: SupportCategoryId;
  display_name: string;
}

export interface CategoriesResponse {
  categories: CategoryResponse[];
}

export interface HealthResponse {
  status: string;
}
