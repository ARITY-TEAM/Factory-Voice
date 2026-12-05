import { useState } from "react";
import { AlertTriangle, Languages, RotateCcw } from "lucide-react";
import type { AiScenarioAnalysisResponse } from "@hear-me/shared";
import { useLanguage } from "../LanguageContext";

interface AiAnalysisResultProps {
  analysis: AiScenarioAnalysisResponse | null;
  error: string;
  retryable?: boolean;
  onRetry: () => void;
  onAcceptCategory: (categoryId: string) => void;
  onDismissCategory: (categoryId: string) => void;
  acceptedIds: string[];
  dismissedIds: string[];
  variant?: "card" | "chat";
}

function formatLanguageLabel(code: string): string {
  if (code === "amh" || code === "am") return "Amharic (amh)";
  if (code === "mixed") return "Mixed Amharic & English";
  return "English (eng)";
}

export default function AiAnalysisResult({
  analysis,
  error,
  retryable = true,
  onRetry,
  onAcceptCategory,
  onDismissCategory,
  acceptedIds,
  dismissedIds,
  variant = "card",
}: AiAnalysisResultProps) {
  const { t } = useLanguage();
  const [showTranslation, setShowTranslation] = useState(false);
  const isChat = variant === "chat";

  if (error) {
    return (
      <div
        className={`ai-feedback-card ai-feedback-card--error ${
          isChat ? "ai-feedback-card--chat" : ""
        }`}
        role="alert"
      >
        <p className="message error">{error}</p>
        <div className="ai-feedback-actions">
          {retryable && (
            <button
              type="button"
              className="button button--outline button--small"
              onClick={onRetry}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t("Retry AI analysis")}
            </button>
          )}
          <span className="note">
            {isChat
              ? t("Your message stays in the conversation above, and manual category selection is always available.")
              : t("Your text is preserved above, and manual category selection remains available.")}
          </span>
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  const isUrgentOrHigh =
    analysis.riskLevel === "urgent" || analysis.riskLevel === "high";
  const hasSeparateTranslation =
    Boolean(analysis.translatedText) &&
    analysis.translatedText.trim() !== analysis.originalText.trim();

  const visibleSuggestions = analysis.suggestedCategories.filter(
    (item) => !dismissedIds.includes(item.categoryId),
  );

  return (
    <div
      className={`ai-result-card ${isChat ? "ai-result-card--chat" : ""}`}
      aria-live="polite"
    >
      <div className="ai-result-header">
        <div className="ai-result-badges">
          <span className="badge badge--muted">
            {t("Detected: {language}").replace("{language}", t(formatLanguageLabel(analysis.detectedLanguage)))}
          </span>
          <span className="badge badge--muted">
            {t("Response: {language}").replace("{language}", t(formatLanguageLabel(analysis.responseLanguage)))}
          </span>
          {analysis.fallbackUsed && (
            <span className="badge badge--priority-serious">
              {t("Provider unavailable — manual fallback")}
            </span>
          )}
        </div>

        {hasSeparateTranslation && (
          <button
            type="button"
            className="button button--text button--small"
            onClick={() => setShowTranslation((prev) => !prev)}
          >
            <Languages size={15} aria-hidden="true" />
            {t(showTranslation ? "Hide translation" : "View translation")}
          </button>
        )}
      </div>

      {analysis.fallbackUsed && analysis.errorMessage && (
        <div className="ai-feedback-actions">
          <p className="message error">{analysis.errorMessage}</p>
          {analysis.retryable !== false && (
            <button
              type="button"
              className="button button--outline button--small"
              onClick={onRetry}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t("Retry AI analysis")}
            </button>
          )}
        </div>
      )}

      {showTranslation && hasSeparateTranslation && (
        <div className="ai-translation-box">
          <strong>{t("Translated reference")}</strong>
          <p>{analysis.translatedText}</p>
        </div>
      )}

      {(isUrgentOrHigh || analysis.safetyGuidance) && (
        <div
          className={`ai-safety-banner ${
            isUrgentOrHigh ? "ai-safety-banner--urgent" : "ai-safety-banner--standard"
          }`}
          role={isUrgentOrHigh ? "alert" : "note"}
        >
          <div className="ai-safety-title">
            <AlertTriangle size={16} aria-hidden="true" />
            <strong>
              {analysis.riskLevel === "urgent"
                ? t("Immediate safety note")
                : analysis.riskLevel === "high"
                  ? t("Safety reminder")
                  : t("Important notice")}
            </strong>
          </div>
          <p>{analysis.safetyGuidance}</p>
        </div>
      )}

      {analysis.situationSummary && (
        <div className="ai-summary-block">
          <h3>{t("Situation summary")}</h3>
          <p>{analysis.situationSummary}</p>
        </div>
      )}

      {analysis.response && (
        <div className="ai-response-block">
          <h3>{t("Guidance")}</h3>
          <p>{analysis.response}</p>
        </div>
      )}

      {analysis.requiresClarification && analysis.clarificationQuestion && (
        <div className="ai-clarification-box">
          <strong>{t("Helpful clarification (optional)")}</strong>
          <p>{analysis.clarificationQuestion}</p>
        </div>
      )}

      {analysis.identifiedNeeds.length > 0 && (
        <div className="ai-needs-chips" aria-label={t("Identified needs")}>
          {analysis.identifiedNeeds.map((need) => (
            <span className="badge" key={need}>
              {need}
            </span>
          ))}
        </div>
      )}

      {visibleSuggestions.length > 0 && (
        <div className="suggestion-list">
          <h3>{t("Suggested categories to review")}</h3>
          <p>
            {t("Suggestions are AI-generated and unconfirmed. Nothing is selected until you choose Accept, and service availability is not guaranteed.")}
          </p>
          {visibleSuggestions.map((item) => {
            const isAccepted = acceptedIds.includes(item.categoryId);
            return (
              <div className="suggestion-row" key={item.categoryId}>
                <div className="suggestion-info">
                  <div className="suggestion-title-line">
                    <strong>{t(item.categoryName)}</strong>
                    {item.isPrimary && (
                      <span className="badge">{t("Primary suggestion")}</span>
                    )}
                    {typeof item.confidence === "number" && (
                      <span className="badge badge--muted">
                        {t("Confidence {percent}%").replace("{percent}", String(Math.round(item.confidence * 100)))}
                      </span>
                    )}
                  </div>
                  <p className="suggestion-reason">{item.reason}</p>
                </div>
                <div className="suggestion-actions">
                  <button
                    type="button"
                    className="button button--small button--primary"
                    onClick={() => onAcceptCategory(item.categoryId)}
                    disabled={isAccepted}
                  >
                    {t(isAccepted ? "Accepted" : "Accept")}
                  </button>
                  {!isAccepted && (
                    <button
                      type="button"
                      className="button button--small button--outline"
                      onClick={() => onDismissCategory(item.categoryId)}
                    >
                      {t("Dismiss")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
