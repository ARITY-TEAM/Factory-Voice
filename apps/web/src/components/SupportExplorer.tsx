import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  BadgeCheck,
  Briefcase,
  Bus,
  Check,
  Clock,
  HeartHandshake,
  HeartPulse,
  Home,
  Info,
  Languages,
  LifeBuoy,
  MapPin,
  MoreHorizontal,
  Phone,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_IDS,
  type AiLanguageCode,
  type AiScenarioAnalysisResponse,
  type Resource,
  type SupportCategoryId,
} from "@hear-me/shared";

import {
  AiApiClientError,
  analyzeScenarioWithAi,
  translateScenarioText,
} from "../aiApi";
import { API_BASE_URL } from "../config";
import { DEMO_RESOURCES } from "../mockResources";
import { useLanguage } from "../LanguageContext";
import AiAnalysisResult from "./AiAnalysisResult";
import VoiceRecorderInput from "./VoiceRecorderInput";
import "./support.css";

type DirectoryState = "loading" | "ready" | "fallback";

const CATEGORY_ICONS: Record<SupportCategoryId, LucideIcon> = {
  immediate_safety: ShieldAlert,
  medical_care: HeartPulse,
  safe_accommodation: Home,
  psychosocial_support: HeartHandshake,
  legal_assistance: Scale,
  protection_services: ShieldCheck,
  child_protection: Users,
  food_basic_needs: Utensils,
  transportation: Bus,
  financial_economic_support: Wallet,
  worker_rights_exploitation_support: Briefcase,
  other: MoreHorizontal,
};

function categoryName(id: SupportCategoryId) {
  return CATEGORIES.find((category) => category.id === id)?.displayName ?? id;
}

export default function SupportExplorer() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<SupportCategoryId[]>([]);
  const [description, setDescription] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [speechLanguage, setSpeechLanguage] = useState<AiLanguageCode>("amh");
  const [preferredLanguage, setPreferredLanguage] = useState<"eng" | "amh">("eng");
  const [analysis, setAnalysis] = useState<AiScenarioAnalysisResponse | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryable, setRetryable] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatedPreview, setTranslatedPreview] = useState<{
    text: string;
    target: "eng" | "amh";
  } | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [directoryState, setDirectoryState] = useState<DirectoryState>("loading");

  const resultsRef = useRef<HTMLElement | null>(null);
  const chatThreadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadResources() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/resources`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Resource directory unavailable");
        const data = (await response.json()) as Resource[];
        if (data.length) {
          setResources(data);
          setDirectoryState("ready");
        } else {
          setResources(DEMO_RESOURCES);
          setDirectoryState("fallback");
        }
      } catch {
        if (!controller.signal.aborted) {
          setResources(DEMO_RESOURCES);
          setDirectoryState("fallback");
        }
      }
    }

    void loadResources();
    return () => controller.abort();
  }, []);

  const matchingResources = useMemo(
    () => resources.filter((resource) => selected.includes(resource.category)),
    [resources, selected],
  );

  useEffect(() => {
    const node = chatThreadRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [sentMessage, analyzing, analysis, errorMessage, translatedPreview]);

  const toggleCategory = (id: SupportCategoryId) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((categoryId) => categoryId !== id)
        : [...current, id],
    );
  };

  const acceptSuggestion = (categoryId: string) => {
    if (!CATEGORY_IDS.includes(categoryId as SupportCategoryId)) return;
    const typedId = categoryId as SupportCategoryId;
    setSelected((current) =>
      current.includes(typedId) ? current : [...current, typedId],
    );
  };

  const rejectSuggestion = (categoryId: string) => {
    setDismissedIds((current) =>
      current.includes(categoryId) ? current : [...current, categoryId],
    );
  };

  const analyze = async (overrideText?: string) => {
    const text = (overrideText ?? description).trim();
    if (!text || !consent) {
      setErrorMessage(
        t("Enter or record a short description and give consent before requesting AI suggestions."),
      );
      setRetryable(false);
      return;
    }

    setSentMessage(text);
    setDescription("");
    setAnalyzing(true);
    setErrorMessage("");
    setRetryable(true);
    setDismissedIds([]);
    setTranslatedPreview(null);

    try {
      const result = await analyzeScenarioWithAi({
        text,
        preferredLanguage,
        categoryDomain: "support",
        consent: true,
      });
      setAnalysis(result);
    } catch (error) {
      if (error instanceof AiApiClientError) {
        setErrorMessage(error.message);
        setRetryable(error.retryable);
        if (error.fallback) {
          setAnalysis(error.fallback);
        }
      } else {
        setErrorMessage(
          t("Suggestions are unavailable right now. Your message stays in the chat and you can still choose categories manually."),
        );
        setRetryable(true);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const translateDescription = async (target: "eng" | "amh") => {
    const text = description.trim() || sentMessage.trim();
    if (!text || !consent) {
      setErrorMessage(t("Enter text and check consent before translating."));
      setRetryable(false);
      return;
    }
    setTranslating(true);
    setErrorMessage("");
    try {
      const result = await translateScenarioText({
        text,
        targetLanguage: target,
        consent: true,
      });
      setTranslatedPreview({
        text: result.translatedText,
        target: result.targetLanguage,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof AiApiClientError
          ? error.message
          : t("Translation is unavailable right now. Your original text is preserved."),
      );
      setRetryable(true);
    } finally {
      setTranslating(false);
    }
  };

  const editSentMessage = () => {
    if (!sentMessage) return;
    setDescription(sentMessage);
    requestAnimationFrame(() => {
      document.getElementById("support-description")?.focus();
    });
  };

  const scrollToResults = () => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const selectionStatus =
    directoryState === "loading"
      ? t("Loading the support directory…")
      : selected.length === 0
        ? t("Pick a category to see matching services.")
        : `${matchingResources.length} ${t(matchingResources.length === 1 ? "service matches" : "services match")} ${t("your selection")}.`;

  return (
    <div className="support-page">
      <header className="support-hero">
        <div className="support-hero-copy">
          <p className="support-eyebrow">
            <LifeBuoy size={14} aria-hidden="true" />
            {t("Support directory")}
          </p>
          <h1>{t("Find support that fits what you are going through.")}</h1>
          <p className="support-hero-lede">
            {t("Browse services for safety, health, legal help and everyday needs. Choose a category, or describe your situation in English or Amharic and let the assistant suggest where to start.")}
          </p>
          <ul className="support-chips" aria-label={t("Support options")}>
            <li>
              <ShieldCheck size={14} aria-hidden="true" />
              {t("Confidential by default")}
            </li>
            <li>
              <Languages size={14} aria-hidden="true" />
              {t("English & Amharic")}
            </li>
            <li>
              <HeartHandshake size={14} aria-hidden="true" />
              {t("No account needed")}
            </li>
          </ul>
        </div>

        <aside className="support-hero-card" aria-label={t("Urgent help")}>
          <span className="support-hero-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </span>
          <p className="support-hero-card-label">{t("Need urgent help?")}</p>
          <p>
            {t("If you or someone else is in immediate danger, contact local emergency services first. This directory is not an emergency line.")}
          </p>
          <span className="support-hero-card-meta">
            <ShieldCheck size={12} aria-hidden="true" />
            {t("You stay in control of your details")}
          </span>
        </aside>
      </header>

      <div className="support-studio">
        <div className="support-main">
          <section className="support-card" aria-labelledby="support-categories">
            <div className="support-card-head">
              <div>
                <p className="support-kicker">{t("Step 1 · Choose")}</p>
                <h2 id="support-categories">{t("What kind of help do you need?")}</h2>
                <p>
                  {t("Select one or more areas. The directory updates as you choose.")}
                </p>
              </div>
              {selected.length > 0 && (
                <button
                  type="button"
                  className="support-clear"
                  onClick={() => setSelected([])}
                >
                  {t("Clear all")}
                </button>
              )}
            </div>

            <div className="support-cats">
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category.id];
                const isSelected = selected.includes(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`support-cat ${isSelected ? "is-selected" : ""}`}
                    onClick={() => toggleCategory(category.id)}
                    aria-pressed={isSelected}
                  >
                    <span className="support-cat-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span className="support-cat-label">
                      {t(category.displayName)}
                    </span>
                    <span className="support-cat-check" aria-hidden="true">
                      <Check size={12} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            className="support-card support-assist support-assist--chat"
            aria-labelledby="support-assist-title"
          >
            <div className="support-card-head support-assist-head">
              <div className="support-assist-heading">
                <span className="support-assist-icon" aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <div>
                  <p className="support-kicker">{t("Optional · Support assistant")}</p>
                  <h2 id="support-assist-title">
                    {t("Chat with the support assistant")}
                  </h2>
                  <p>
                    {t("Describe what is going on in English, Amharic (አማርኛ), or both. The assistant can suggest where to start. Manual selection always works without it.")}
                  </p>
                </div>
              </div>
              <span className="support-optional">{t("AI chat")}</span>
            </div>

            <div className="support-chat">
              <div
                className="support-chat-thread"
                ref={chatThreadRef}
                role="log"
                aria-live="polite"
                aria-label={t("Support assistant conversation")}
              >
                <div className="chat-row chat-row--assistant">
                  <span className="chat-avatar" aria-hidden="true">
                    <Sparkles size={15} />
                  </span>
                  <div className="chat-bubble chat-bubble--assistant">
                    <span className="chat-author">{t("Support assistant")}</span>
                    <p>
                      {t("Hello. Tell me what you are going through, and I will suggest support categories you can review.")}
                    </p>
                    <p className="chat-hint">
                      {t("You can skip this chat at any time and choose categories manually.")}
                    </p>
                  </div>
                </div>

                {sentMessage && (
                  <div className="chat-row chat-row--user">
                    <div className="chat-bubble chat-bubble--user">
                      <span className="chat-author">{t("You")}</span>
                      <p>{sentMessage}</p>
                      <button
                        type="button"
                        className="chat-edit"
                        onClick={editSentMessage}
                      >
                        {t("Edit message")}
                      </button>
                    </div>
                  </div>
                )}

                {analyzing && (
                  <div className="chat-row chat-row--assistant">
                    <span className="chat-avatar" aria-hidden="true">
                      <Sparkles size={15} />
                    </span>
                    <div
                      className="chat-bubble chat-bubble--assistant chat-typing"
                      role="status"
                      aria-label={t("Support assistant is typing")}
                    >
                      <span className="chat-typing-dot" />
                      <span className="chat-typing-dot" />
                      <span className="chat-typing-dot" />
                    </div>
                  </div>
                )}

                {!analyzing && (analysis || errorMessage) && (
                  <div className="chat-row chat-row--assistant">
                    <span className="chat-avatar" aria-hidden="true">
                      <Sparkles size={15} />
                    </span>
                    <div className="chat-bubble chat-bubble--assistant chat-bubble--result">
                      <span className="chat-author">{t("Support assistant")}</span>
                      <AiAnalysisResult
                        variant="chat"
                        analysis={analysis}
                        error={errorMessage}
                        retryable={retryable}
                        onRetry={() => void analyze(sentMessage || undefined)}
                        onAcceptCategory={acceptSuggestion}
                        onDismissCategory={rejectSuggestion}
                        acceptedIds={selected}
                        dismissedIds={dismissedIds}
                      />
                    </div>
                  </div>
                )}

                {translatedPreview && (
                  <div className="chat-row chat-row--assistant">
                    <span className="chat-avatar" aria-hidden="true">
                      <Languages size={15} />
                    </span>
                    <div className="chat-bubble chat-bubble--assistant">
                      <span className="chat-author">
                        {t("Translation")} (
                        {translatedPreview.target === "amh"
                          ? t("Amharic")
                          : t("English")}
                        )
                      </span>
                      <p>{translatedPreview.text}</p>
                      <p className="chat-hint">
                        {t("Your original message is kept in the conversation above.")}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="support-chat-composer">
                <label
                  className="consent-control support-chat-consent"
                  htmlFor="support-consent"
                >
                  <input
                    id="support-consent"
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span>
                    {t("I agree to send this optional voice or text message for AI transcription, translation, and category suggestions. I understand this is optional.")}
                  </span>
                </label>

                <VoiceRecorderInput
                  variant="chat"
                  value={description}
                  onChange={(next) => {
                    setDescription(next);
                    setTranslatedPreview(null);
                  }}
                  speechLanguage={speechLanguage}
                  onSpeechLanguageChange={setSpeechLanguage}
                  onDetectedLanguage={(detected) => {
                    if (detected === "amh" || detected === "eng") {
                      setPreferredLanguage(detected);
                    }
                  }}
                  disabled={analyzing}
                  textareaId="support-description"
                  label={t("Message the support assistant")}
                  placeholder={t("Message the support assistant…")}
                  onSend={() => void analyze()}
                  sendDisabled={!consent || !description.trim() || analyzing}
                  sending={analyzing}
                  sendLabel={t("Send message to the support assistant")}
                />

                <div className="support-chat-toolbar">
                  <div className="voice-lang-select">
                    <label htmlFor="support-response-lang">
                      {t("Response language")}
                    </label>
                    <select
                      id="support-response-lang"
                      value={preferredLanguage}
                      onChange={(event) =>
                        setPreferredLanguage(
                          event.target.value as "eng" | "amh",
                        )
                      }
                      disabled={analyzing}
                    >
                      <option value="eng">{t("English (eng)")}</option>
                      <option value="amh">{t("Amharic — አማርኛ (amh)")}</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="button button--outline button--small"
                    onClick={() =>
                      void translateDescription(
                        preferredLanguage === "amh" ? "eng" : "amh",
                      )
                    }
                    disabled={
                      !consent ||
                      (!description.trim() && !sentMessage.trim()) ||
                      translating ||
                      analyzing
                    }
                  >
                    <Languages size={15} aria-hidden="true" />
                    {translating
                      ? t("Translating...")
                      : preferredLanguage === "amh"
                        ? t("Translate to English")
                        : t("Translate to Amharic")}
                  </button>
                </div>

                <p className="support-chat-note">
                  {t("Enter sends · Shift + Enter adds a new line. Audio and text are sent only after you check consent. Suggestions are informational only and do not guarantee service availability.")}
                </p>
              </div>
            </div>
          </section>

          <section
            className="support-results"
            id="support-results"
            ref={resultsRef}
            aria-labelledby="support-results-title"
            aria-busy={directoryState === "loading"}
          >
            <div className="support-results-head">
              <div>
                <p className="support-kicker">{t("Step 2 · Match")}</p>
                <h2 id="support-results-title">
                  {selected.length > 0
                    ? t("Services that may help")
                    : t("Support services")}
                </h2>
                <p>
                  {selected.length > 0
                    ? t("Matched to the categories you chose. Check details directly before relying on a listing.")
                    : t("Choose one or more categories above to see matching directory entries.")}
                </p>
              </div>
              {selected.length > 0 && directoryState !== "loading" && (
                <span className="support-count">
                  {matchingResources.length}{" "}
                  {matchingResources.length === 1 ? "service" : "services"}
                </span>
              )}
            </div>

            {directoryState === "fallback" && (
              <div className="support-alert" role="note">
                <Info size={16} aria-hidden="true" />
                <span>
                  {t("The service directory is not populated or could not be reached. Showing synthetic demonstration entries only.")}
                </span>
              </div>
            )}

            {directoryState === "loading" ? (
              <div className="support-empty" role="status">
                <span className="support-empty-icon" aria-hidden="true">
                  <Search size={20} />
                </span>
                <strong>{t("Loading support options…")}</strong>
                <p>{t("This will only take a moment.")}</p>
              </div>
            ) : selected.length === 0 ? (
              <div className="support-empty">
                <span className="support-empty-icon" aria-hidden="true">
                  <Search size={20} />
                </span>
                <strong>{t("Choose a category to get started")}</strong>
                <p>{t("Matching directory entries will appear here.")}</p>
              </div>
            ) : matchingResources.length === 0 ? (
              <div className="support-empty">
                <span className="support-empty-icon" aria-hidden="true">
                  <LifeBuoy size={20} />
                </span>
                <strong>{t("No directory entries match these categories yet")}</strong>
                <p>{t("Adjust your selection or try again later.")}</p>
              </div>
            ) : (
              <div className="support-results-grid">
                {matchingResources.map((resource) => {
                  const Icon = CATEGORY_ICONS[resource.category];
                  const isDemo =
                    directoryState === "fallback" ||
                    resource.verification_status === "demo_only";
                  const statusClass = isDemo
                    ? "is-demo"
                    : resource.verification_status === "verified"
                      ? "is-verified"
                      : "is-pending";
                  const statusLabel = isDemo
                    ? t("Demo only")
                    : resource.verification_status === "verified"
                      ? t("Verified")
                      : t("Needs verification");

                  return (
                    <article className="support-resource" key={resource.id}>
                      <div className="support-resource-top">
                        <span className="support-resource-icon" aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <div className="support-resource-heading">
                          <span className="support-resource-cat">
                            {t(categoryName(resource.category))}
                          </span>
                          <h3>{resource.name}</h3>
                        </div>
                        <span className={`support-status ${statusClass}`}>
                          {isDemo ? (
                            <Info size={11} aria-hidden="true" />
                          ) : (
                            <BadgeCheck size={11} aria-hidden="true" />
                          )}
                          {statusLabel}
                        </span>
                      </div>

                      <p className="support-resource-desc">
                        {resource.service_coverage}
                      </p>

                      <dl className="support-resource-meta">
                        <div>
                          <dt>
                            <MapPin size={12} aria-hidden="true" />
                            {t("Region")}
                          </dt>
                          <dd>{resource.region}</dd>
                        </div>
                        <div>
                          <dt>
                            <Users size={12} aria-hidden="true" />
                            {t("Eligibility")}
                          </dt>
                          <dd>{resource.eligibility}</dd>
                        </div>
                        <div>
                          <dt>
                            <Clock size={12} aria-hidden="true" />
                            {t("Hours")}
                          </dt>
                          <dd>{resource.operating_hours}</dd>
                        </div>
                        <div>
                          <dt>
                            <Phone size={12} aria-hidden="true" />
                            {t("Contact method")}
                          </dt>
                          <dd>{resource.contact_method}</dd>
                        </div>
                      </dl>

                      {isDemo && (
                        <p className="support-resource-note">
                          {t("Synthetic example; this is not a real service or contact.")}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {directoryState === "ready" && (
              <p className="support-note support-footnote">
                {t("Directory information may need verification. Check details directly before relying on any listing.")}
              </p>
            )}
          </section>
        </div>

        <aside className="support-rail" aria-label={t("Your support selection")}>
          <section className="support-rail-card">
            <p className="support-rail-eyebrow">{t("Your selection")}</p>
            <p className="support-rail-count">
              <strong>{selected.length}</strong>
              <span>
                {t(selected.length === 1 ? "category chosen" : "categories chosen")}
              </span>
            </p>

            {selected.length > 0 ? (
              <div className="support-selected-chips">
                {selected.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="support-chip"
                    onClick={() => toggleCategory(id)}
                    aria-label={t("Remove {category}").replace("{category}", t(categoryName(id)))}
                  >
                    {t(categoryName(id))}
                    <X size={12} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="support-rail-hint">
                {t("Select what feels closest. You can choose more than one area.")}
              </p>
            )}

            <p className="support-rail-status" role="status">
              {selectionStatus}
            </p>

            <div className="support-rail-actions">
              <button
                type="button"
                className="support-rail-view"
                onClick={scrollToResults}
                disabled={selected.length === 0}
              >
                {t("View matching services")}
                <ArrowDown size={15} aria-hidden="true" />
              </button>
              {selected.length > 0 && (
                <button
                  type="button"
                  className="support-rail-clear"
                  onClick={() => setSelected([])}
                >
                  {t("Clear selection")}
                </button>
              )}
            </div>
          </section>

          <div className="support-rail-note">
            <span className="support-rail-note-icon" aria-hidden="true">
              <ShieldCheck size={17} />
            </span>
            <div>
              <strong>{t("Private by default")}</strong>
              <p>
                {t("No account is needed. You only share what you choose to share.")}
              </p>
            </div>
          </div>

          <p className="support-rail-danger">
            <AlertTriangle size={14} aria-hidden="true" />
            {t("Not an emergency line. If someone is in danger, contact local emergency support.")}
          </p>
        </aside>
      </div>
    </div>
  );
}
