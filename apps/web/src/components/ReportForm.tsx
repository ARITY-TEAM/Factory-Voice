import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Hash,
  HardHat,
  Lock,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Scale,
  Shield,
  ShieldCheck,
  UserRound,
  Voicemail,
  type LucideIcon,
} from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  type AiLanguageCode,
  type AiScenarioAnalysisResponse,
  type ComplaintCategoryId,
  type ComplaintContactMethod,
  type ComplaintCreatedResponse,
  type ComplaintCreateRequest,
  type ComplaintIdentity,
} from "@hear-me/shared";

import { AiApiClientError, analyzeScenarioWithAi } from "../aiApi";
import { API_BASE_URL } from "../config";
import { useLanguage } from "../LanguageContext";
import AiAnalysisResult from "./AiAnalysisResult";
import PhoneSimulator from "./PhoneSimulator";
import VoiceRecorderInput from "./VoiceRecorderInput";
import "./report.css";

type ReportChannel = "web" | "ussd" | "voicemail";

const REPORT_CHANNELS = [
  {
    id: "web",
    icon: MessageSquare,
    title: "Report on this page",
    short: "Web form",
    text: "Use the private web form. Best if you want to add more detail.",
    meta: "Web form",
  },
  {
    id: "ussd",
    icon: Hash,
    title: "Use USSD",
    short: "USSD",
    text: "Dial *712# on any basic phone. No data or airtime needed.",
    meta: "*712#",
  },
  {
    id: "voicemail",
    icon: Voicemail,
    title: "Leave a voicemail",
    short: "Voicemail",
    text: "Call the private voicemail line and record a message.",
    meta: "Call",
  },
] as const;

const CATEGORY_ICONS: Record<ComplaintCategoryId, LucideIcon> = {
  sexual_harassment: Shield,
  verbal_harassment: MessageCircle,
  threats: AlertTriangle,
  unfair_treatment: Scale,
  unsafe_conditions: HardHat,
  other: MoreHorizontal,
};

const CATEGORY_HINTS: Record<ComplaintCategoryId, string> = {
  sexual_harassment: "Unwanted sexual words or contact",
  verbal_harassment: "Shouting, insults or demeaning words",
  threats: "Someone threatened your safety",
  unfair_treatment: "Unfair shifts, pay or treatment",
  unsafe_conditions: "Unsafe machines, hazards or environment",
  other: "Something else that feels wrong",
};

const WEB_STEPS = [
  { label: "Category", title: "What happened?" },
  { label: "Safety", title: "Is anyone in danger?" },
  { label: "Privacy", title: "How should we handle your report?" },
  { label: "Details", title: "Add details and send" },
] as const;

const CONTACT_LABELS: Record<ComplaintContactMethod, string> = {
  sms: "SMS",
  call: "Phone call",
  peer: "Peer representative",
  none: "No contact",
};

const CONTACT_OPTIONS: ComplaintContactMethod[] = [
  "sms",
  "call",
  "peer",
  "none",
];

interface ReportFormProps {
  onTrack: (caseCode: string) => void;
}

export default function ReportForm({ onTrack }: ReportFormProps) {
  const { t } = useLanguage();
  const wizardRef = useRef<HTMLElement | null>(null);
  const hasChangedStepRef = useRef(false);
  const submittingRef = useRef(false);
  const [channel, setChannel] = useState<ReportChannel>("web");
  const [webStep, setWebStep] = useState(1);
  const [category, setCategory] = useState<ComplaintCategoryId | "">("");
  const [immediateDanger, setImmediateDanger] = useState<boolean | null>(null);
  const [identity, setIdentity] = useState<ComplaintIdentity>("anonymous");
  const [contactMethod, setContactMethod] =
    useState<ComplaintContactMethod>("none");
  const [safeContact, setSafeContact] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [result, setResult] = useState<ComplaintCreatedResponse | null>(null);

  const [speechLanguage, setSpeechLanguage] = useState<AiLanguageCode>("amh");
  const [responseLanguage, setResponseLanguage] = useState<"eng" | "amh">("eng");
  const [aiAssistOpen, setAiAssistOpen] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AiScenarioAnalysisResponse | null>(null);
  const [aiError, setAiError] = useState("");
  const [aiRetryable, setAiRetryable] = useState(true);
  const [dismissedAiIds, setDismissedAiIds] = useState<string[]>([]);

  const needsContact = identity === "confidential";
  const needsPhone =
    needsContact && (contactMethod === "sms" || contactMethod === "call");

  useEffect(() => {
    if (channel !== "web") return;
    if (!hasChangedStepRef.current) {
      hasChangedStepRef.current = true;
      return;
    }
    wizardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [channel, webStep]);

  function nextWebStep() {
    if (webStep === 1 && !category) {
      setError(t("Choose a workplace problem category to continue."));
      return;
    }
    if (webStep === 2 && immediateDanger === null) {
      setError(t("Please answer whether anyone is in immediate danger."));
      return;
    }
    if (webStep === 3 && needsPhone && !safeContact.trim()) {
      setError(t("Enter a safe phone number or choose another contact method."));
      return;
    }
    if (webStep >= WEB_STEPS.length) return;
    setError("");
    // Set the exact next step rather than incrementing a previous value. This
    // prevents a double tap/click from skipping the details step entirely.
    setWebStep(webStep + 1);
  }

  function previousWebStep() {
    setError("");
    setWebStep(Math.max(webStep - 1, 1));
  }

  function reset() {
    setWebStep(1);
    setCategory("");
    setImmediateDanger(null);
    setIdentity("anonymous");
    setContactMethod("none");
    setSafeContact("");
    setDescription("");
    setError("");
    setCopied("");
    setResult(null);
    setAiAssistOpen(false);
    setAiConsent(false);
    setAiAnalysis(null);
    setAiError("");
    setDismissedAiIds([]);
  }

  async function copyCredential(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(t("{label} copied").replace("{label}", t(label)));
    } catch {
      setCopied(t("Copy is unavailable here. Please write the details down."));
    }
  }

  async function analyzeDescription() {
    if (!aiConsent || !description.trim()) {
      setAiError(
        t("Check the optional AI consent box and enter or transcribe a description first."),
      );
      setAiRetryable(false);
      return;
    }

    setAnalyzing(true);
    setAiError("");
    setAiRetryable(true);
    setDismissedAiIds([]);

    try {
      const response = await analyzeScenarioWithAi({
        text: description.trim(),
        preferredLanguage: responseLanguage,
        categoryDomain: "complaint",
        consent: true,
      });
      setAiAnalysis(response);
    } catch (err) {
      if (err instanceof AiApiClientError) {
        setAiError(err.message);
        setAiRetryable(err.retryable);
        if (err.fallback) setAiAnalysis(err.fallback);
      } else {
        setAiError(
          t("AI category assist is unavailable right now. You can select a category manually above."),
        );
        setAiRetryable(true);
      }
    } finally {
      setAnalyzing(false);
    }
  }

  function acceptComplaintCategory(categoryId: string) {
    const match = COMPLAINT_CATEGORIES.find((item) => item.id === categoryId);
    if (match) {
      setCategory(match.id);
    }
  }

  async function submit() {
    if (submittingRef.current) return;
    setError("");
    if (!category) {
      setError(t("Choose a workplace problem category."));
      return;
    }
    if (immediateDanger === null) {
      setError(t("Please answer whether anyone is in immediate danger."));
      return;
    }
    if (needsPhone && !safeContact.trim()) {
      setError(t("Enter a safe phone number or choose another contact method."));
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    const payload: ComplaintCreateRequest = {
      category,
      description: description.trim(),
      identity,
      contact_method: needsContact ? contactMethod : "none",
      safe_contact: needsPhone ? safeContact.trim() : "",
      immediate_danger: immediateDanger,
      language: responseLanguage === "amh" ? "am" : "en",
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError(
          response.status === 400
            ? t("Some report details need attention. Check the fields and try again.")
            : t("We could not submit the report. Please try again."),
        );
        return;
      }
      setResult((await response.json()) as ComplaintCreatedResponse);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(t("We could not reach the reporting service. Please try again."));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="report-page report-page--receipt">
        <section className="report-card receipt-panel" aria-live="polite">
          <div className="success-banner">
            <span className="success-icon" aria-hidden="true">
              ✓
            </span>
            <div>
              <strong>{t("Report submitted successfully")}</strong>
              <p>{t("Write down or copy your case code and PIN before leaving.")}</p>
            </div>
          </div>
          <p className="report-eyebrow">{t("Report submitted")}</p>
          <h1>{t("Keep these details somewhere safe")}</h1>
          <p className="report-card-lede">
            {t("You will need both your case code and PIN to check progress. The PIN is shown only in this confirmation.")}
          </p>
          <p className="report-card-lede">
            {t("A caseworker's written recommendation will appear in Track a Case after they review your report.")}
          </p>
          <div className="case-receipt">
            <div>
              <span>{t("Case code")}</span>
              <strong className="code">{result.case_code}</strong>
              <button
                type="button"
                className="button button--outline button--small"
                onClick={() => void copyCredential(result.case_code, "Case code")}
              >
                {t("Copy case code")}
              </button>
            </div>
            {result.pin && (
              <div>
                <span>{t("Private PIN")}</span>
                <strong className="code">{result.pin}</strong>
                <button
                  type="button"
                  className="button button--outline button--small"
                  onClick={() => void copyCredential(result.pin ?? "", "PIN")}
                >
                  {t("Copy PIN")}
                </button>
              </div>
            )}
          </div>
          {copied && (
            <p className="message" role="status">
              {copied}
            </p>
          )}
          <div className="receipt-next">
            <h2>{t("What to do next")}</h2>
            <ol className="report-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>{t("Save your details")}</strong>
                  <p>
                    {t("Write down the case code and PIN, or copy them somewhere private.")}
                  </p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>{t("Track your case")}</strong>
                  <p>
                    {t("Use Track a Case at any time to see updates and messages from staff.")}
                  </p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>{t("Stay safe")}</strong>
                  <p>
                    {t("Share only what feels safe. You can remain anonymous throughout.")}
                  </p>
                </div>
              </li>
            </ol>
          </div>
          <p className="note">
            {t("This service is not an emergency response service. If someone is in immediate danger, contact local emergency support if it is safe to do so.")}
          </p>
          <div className="actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => onTrack(result.case_code)}
            >
              {t("Track this report")}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={reset}
            >
              {t("Submit another report")}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="report-page">
      <header className="report-hero">
        <p className="report-eyebrow">{t("Private reporting")}</p>
        <h1>{t("Report a workplace problem")}</h1>
        <p className="report-hero-lede">
          {t("You can report without giving your name, making an account, or providing a phone number. Only the category and the immediate-danger question are required.")}
        </p>

        <ul className="assurance-chips" aria-label={t("Report privacy options")}>
          <li>{t("No account needed")}</li>
          <li>{t("PIN-protected follow-up")}</li>
          <li>{t("Description is optional")}</li>
        </ul>
      </header>

      <div className="report-studio">
        <div className="report-studio-main">
          {channel === "web" ? (
            <section
              ref={wizardRef}
              className="report-card report-card--wizard"
            >
              <div className="wizard-top">
                <div className="wizard-progress-head">
                  <span>
                    {t("Step {step} of {total}").replace("{step}", String(webStep)).replace("{total}", String(WEB_STEPS.length))}
                  </span>
                  <span>{t(WEB_STEPS[webStep - 1]?.label ?? "")}</span>
                </div>
                <div className="wizard-progress" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.round((webStep / WEB_STEPS.length) * 100)}%`,
                    }}
                  />
                </div>
                <ol className="wizard-steps" aria-label={t("Report progress")}>
                  {WEB_STEPS.map((step, index) => {
                    const number = index + 1;
                    const state =
                      number < webStep
                        ? "done"
                        : number === webStep
                          ? "current"
                          : "todo";
                    return (
                      <li
                        key={step.label}
                        className={`wizard-step is-${state}`}
                        aria-current={number === webStep ? "step" : undefined}
                      >
                        <span className="wizard-step-dot" aria-hidden="true">
                          {number < webStep ? <Check size={11} /> : number}
                        </span>
                        <span className="wizard-step-label">{t(step.label)}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <header className="wizard-head">
                <p className="report-eyebrow">{t("Private web form")}</p>
                <h2>{t(WEB_STEPS[webStep - 1]?.title ?? "Report details")}</h2>
                <p className="report-card-lede">
                  {webStep === 1 &&
                    t("Choose the closest match. You can explain more in the last step.")}
                  {webStep === 2 &&
                    t("This helps staff prioritise the report. This site is not an emergency service.")}
                  {webStep === 3 &&
                    t("You can stay anonymous, or ask for confidential follow-up through a safe channel.")}
                  {webStep === 4 &&
                    t("Add as much or as little as you like, review the summary, then send.")}
                </p>
              </header>

              <form
                className="report-form report-form--wizard"
                onSubmit={(event) => {
                  // Only the explicit "Submit report" button should send the
                  // report. Blocking implicit submissions stops Enter in a
                  // select/input from skipping the details step or submitting
                  // before the person has had a chance to fill it in.
                  event.preventDefault();
                }}
                noValidate
              >
                {webStep === 1 && (
                  <div className="wizard-screen">
                    <div
                      className="category-grid"
                      role="radiogroup"
                      aria-label={t("What happened?")}
                    >
                      {COMPLAINT_CATEGORIES.map((item) => {
                        const Icon = CATEGORY_ICONS[item.id];
                        const selected = category === item.id;
                        return (
                          <label
                            key={item.id}
                            className={`category-option ${selected ? "is-selected" : ""}`}
                          >
                            <input
                              className="visually-hidden"
                              type="radio"
                              name="category"
                              value={item.id}
                              checked={selected}
                              onChange={() => {
                                setCategory(item.id);
                                setError("");
                              }}
                            />
                            <span className="category-icon" aria-hidden="true">
                              <Icon size={18} />
                            </span>
                            <span className="category-copy">
                              <strong>{t(item.displayName)}</strong>
                              <span>{t(CATEGORY_HINTS[item.id])}</span>
                            </span>
                            <span className="category-check" aria-hidden="true">
                              <Check size={12} />
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {webStep === 2 && (
                  <div className="wizard-screen">
                    <div className="choice-grid">
                      <label
                        className={`choice-card ${immediateDanger === true ? "is-selected" : ""}`}
                      >
                        <input
                          className="visually-hidden"
                          type="radio"
                          name="danger"
                          checked={immediateDanger === true}
                          onChange={() => {
                            setImmediateDanger(true);
                            setError("");
                          }}
                        />
                        <span className="choice-icon" aria-hidden="true">
                          <AlertTriangle size={18} />
                        </span>
                        <span>
                          <strong>{t("Yes, someone may be in danger")}</strong>
                          <small>{t("We will treat this report as urgent.")}</small>
                        </span>
                      </label>
                      <label
                        className={`choice-card ${immediateDanger === false ? "is-selected" : ""}`}
                      >
                        <input
                          className="visually-hidden"
                          type="radio"
                          name="danger"
                          checked={immediateDanger === false}
                          onChange={() => {
                            setImmediateDanger(false);
                            setError("");
                          }}
                        />
                        <span className="choice-icon" aria-hidden="true">
                          <ShieldCheck size={18} />
                        </span>
                        <span>
                          <strong>{t("No one is in immediate danger")}</strong>
                          <small>{t("Your report will still be reviewed.")}</small>
                        </span>
                      </label>
                    </div>
                    <p className="wizard-footnote">
                      {t("If someone is in immediate danger, contact local emergency support as well if it is safe to do so.")}
                    </p>
                  </div>
                )}

                {webStep === 3 && (
                  <div className="wizard-screen">
                    <div className="choice-grid">
                      <label
                        className={`choice-card ${identity === "anonymous" ? "is-selected" : ""}`}
                      >
                        <input
                          className="visually-hidden"
                          type="radio"
                          name="identity"
                          checked={identity === "anonymous"}
                          onChange={() => {
                            setIdentity("anonymous");
                            setContactMethod("none");
                            setSafeContact("");
                            setError("");
                          }}
                        />
                        <span className="choice-icon" aria-hidden="true">
                          <UserRound size={18} />
                        </span>
                        <span>
                          <strong>{t("Stay anonymous")}</strong>
                          <small>{t("No name, phone number or follow-up.")}</small>
                        </span>
                      </label>
                      <label
                        className={`choice-card ${identity === "confidential" ? "is-selected" : ""}`}
                      >
                        <input
                          className="visually-hidden"
                          type="radio"
                          name="identity"
                          checked={identity === "confidential"}
                          onChange={() => {
                            setIdentity("confidential");
                            if (contactMethod === "none") {
                              setContactMethod("sms");
                            }
                            setError("");
                          }}
                        />
                        <span className="choice-icon" aria-hidden="true">
                          <MessageSquare size={18} />
                        </span>
                        <span>
                          <strong>{t("Confidential follow-up")}</strong>
                          <small>{t("Staff can reply through a safe channel.")}</small>
                        </span>
                      </label>
                    </div>

                    {needsContact && (
                      <div className="wizard-subpanel">
                        <p className="field-label">
                          {t("How can we contact you safely?")}
                        </p>
                        <div className="choice-grid choice-grid--3">
                          {CONTACT_OPTIONS.map((method) => (
                            <label
                              key={method}
                              className={`choice-card choice-card--compact ${contactMethod === method ? "is-selected" : ""}`}
                            >
                              <input
                                className="visually-hidden"
                                type="radio"
                                name="contact"
                                checked={contactMethod === method}
                                onChange={() => {
                                  setContactMethod(method);
                                  setError("");
                                }}
                              />
                              <strong>{t(CONTACT_LABELS[method])}</strong>
                            </label>
                          ))}
                        </div>
                        {needsPhone && (
                          <div className="report-field report-field--contact">
                            <label className="field-label" htmlFor="safeContact">
                              {t("Safe phone number")}
                            </label>
                            <input
                              id="safeContact"
                              type="tel"
                              autoComplete="tel"
                              value={safeContact}
                              onChange={(event) =>
                                setSafeContact(event.target.value)
                              }
                              placeholder={t("Only if it is safe to contact you")}
                              required
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {webStep === 4 && (
                  <div className="wizard-screen">
                    <div className="wizard-detail-banner">
                      <span className="wizard-detail-icon" aria-hidden="true">
                        <MessageSquare size={17} />
                      </span>
                      <div>
                        <strong>{t("Speak or type — your choice")}</strong>
                        <p>
                          {t("Add a description if you want. You can skip it and still send your report.")}
                        </p>
                      </div>
                    </div>

                    <div className="wizard-review-head">
                      <strong>{t("Review your report")}</strong>
                      <span>{t("Use Change to edit any answer")}</span>
                    </div>

                    <div className="wizard-review">
                      <div className="review-row">
                        <span>{t("Category")}</span>
                        <strong>
                          {COMPLAINT_CATEGORIES.find(
                            (item) => item.id === category,
                          )?.displayName ?? t("Not chosen")}
                        </strong>
                        <button type="button" onClick={() => setWebStep(1)}>
                          {t("Change")}
                        </button>
                      </div>
                      <div className="review-row">
                        <span>{t("Immediate danger")}</span>
                        <strong>
                          {t(immediateDanger === true ? "Yes" : "No")}
                        </strong>
                        <button type="button" onClick={() => setWebStep(2)}>
                          {t("Change")}
                        </button>
                      </div>
                      <div className="review-row">
                        <span>{t("Reporting as")}</span>
                        <strong>
                          {identity === "anonymous"
                            ? t("Anonymous")
                            : `${t("Confidential follow-up")} · ${t(CONTACT_LABELS[contactMethod])}`}
                        </strong>
                        <button type="button" onClick={() => setWebStep(3)}>
                          {t("Change")}
                        </button>
                      </div>
                    </div>

                    <VoiceRecorderInput
                      value={description}
                      onChange={setDescription}
                      speechLanguage={speechLanguage}
                      onSpeechLanguageChange={setSpeechLanguage}
                      onDetectedLanguage={(detected) => {
                        if (detected === "amh" || detected === "eng") {
                          setResponseLanguage(detected);
                        }
                      }}
                      disabled={submitting}
                      textareaId="description"
                      label={t("Optional: describe what happened (type or tap the microphone)")}
                      placeholder={t("Share only what you feel comfortable including, or tap the microphone to record your voice.")}
                    />

                    <p className="note">
                      {t("Avoid names or details you do not want stored. Your description is not needed to submit.")}
                    </p>

                    <div className="report-ai-toggle-bar">
                      <button
                        type="button"
                        className="button button--text button--small"
                        onClick={() => setAiAssistOpen((prev) => !prev)}
                      >
                        {aiAssistOpen
                          ? t("Hide optional AI category assist")
                          : t("Optional: Suggest a category from description")}
                      </button>
                    </div>

                    {aiAssistOpen && (
                      <div className="report-ai-assist-panel">
                        <label
                          className="consent-control"
                          htmlFor="report-ai-consent"
                        >
                          <input
                            id="report-ai-consent"
                            type="checkbox"
                            checked={aiConsent}
                            onChange={(event) =>
                              setAiConsent(event.target.checked)
                            }
                          />
                          <span>
                            {t("I agree to send the description above to AI to suggest a category. Avoid names or identifying details.")}
                          </span>
                        </label>

                        <div className="ai-controls-row">
                          <div className="voice-lang-select">
                            <label htmlFor="report-ai-lang">
                              {t("Response language")}
                            </label>
                            <select
                              id="report-ai-lang"
                              value={responseLanguage}
                              onChange={(event) =>
                                setResponseLanguage(
                                  event.target.value as "eng" | "amh",
                                )
                              }
                              disabled={analyzing}
                            >
                              <option value="eng">{t("English (eng)")}</option>
                              <option value="amh">
                                {t("Amharic — አማርኛ (amh)")}
                              </option>
                            </select>
                          </div>
                          <button
                            type="button"
                            className="button button--secondary button--small"
                            onClick={() => void analyzeDescription()}
                            disabled={
                              !aiConsent || !description.trim() || analyzing
                            }
                          >
                            {analyzing
                              ? t("Analyzing...")
                              : t("Suggest report category")}
                          </button>
                        </div>

                        <AiAnalysisResult
                          analysis={aiAnalysis}
                          error={aiError}
                          retryable={aiRetryable}
                          onRetry={() => void analyzeDescription()}
                          onAcceptCategory={acceptComplaintCategory}
                          onDismissCategory={(id) =>
                            setDismissedAiIds((prev) =>
                              prev.includes(id) ? prev : [...prev, id],
                            )
                          }
                          acceptedIds={category ? [category] : []}
                          dismissedIds={dismissedAiIds}
                        />
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <p className="message error" role="alert">
                    {error}
                  </p>
                )}

                <div className="wizard-actions">
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={previousWebStep}
                    disabled={webStep === 1}
                  >
                    {t("Back")}
                  </button>
                  {webStep < WEB_STEPS.length ? (
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={nextWebStep}
                    >
                      {t("Continue")}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() => void submit()}
                      disabled={submitting}
                    >
                      {submitting ? t("Submitting report...") : t("Submit report")}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="report-submit-note">
                  <Lock size={15} aria-hidden="true" />
                  {t("No account needed. You stay in control of your details.")}
                </p>
              </form>
            </section>

          ) : (
            <section className="report-card phone-card">
              <div className="phone-card-head">
                <div>
                  <p className="report-eyebrow">
                    {channel === "ussd"
                      ? t("USSD simulator")
                      : t("Voicemail simulator")}
                  </p>
                  <h2>
                    {channel === "ussd"
                      ? t("Dial *712# on a basic phone")
                      : "Call 0800 712 712"}
                  </h2>
                </div>
                <span className="phone-live-badge">
                  <i aria-hidden="true" />
                  {t("Live demo")}
                </span>
              </div>
              <p className="report-card-lede">
                {channel === "ussd"
                  ? t("Use the keypad exactly like a basic phone. This runs the real USSD menu and creates a real case.")
                  : t("Tap call, record or type a message, then send. This creates a real case.")}
              </p>

              <PhoneSimulator
                mode={channel}
                onTrack={onTrack}
                onOpenReceipt={setResult}
              />
            </section>
          )}
        </div>

        <aside className="report-rail" aria-label={t("Choose how to report")}>
          <p className="rail-eyebrow">{t("Choose how to report")}</p>
          <div
            className="channel-stack"
            role="tablist"
            aria-label={t("Reporting channel")}
          >
            {REPORT_CHANNELS.map((item) => {
              const Icon = item.icon;
              const isActive = channel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`channel-card ${isActive ? "is-active" : ""}`}
                  onClick={() => setChannel(item.id)}
                >
                  <span className="channel-icon">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="channel-copy">
                    <span className="channel-title-row">
                      <strong className="channel-title">{t(item.title)}</strong>
                      <strong className="channel-title channel-title--short">
                        {t(item.short)}
                      </strong>
                      {isActive && (
                        <span className="channel-active-label">{t("Active")}</span>
                      )}
                    </span>
                    <span className="channel-text">{t(item.text)}</span>
                    <span className="channel-meta">{item.meta}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rail-note">
            <span className="rail-note-icon">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{t("Private by default")}</strong>
              <p>
                {t("Stay anonymous, skip the description, and choose if or how staff contact you.")}
              </p>
            </div>
          </div>

          <p className="rail-danger">
            <AlertTriangle size={14} aria-hidden="true" />
            {t("Not an emergency line. If someone is in danger, contact local emergency support.")}
          </p>
        </aside>
      </div>
    </div>
  );
}
