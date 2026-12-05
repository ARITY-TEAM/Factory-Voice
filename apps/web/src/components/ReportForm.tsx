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
      setError("Choose a workplace problem category to continue.");
      return;
    }
    if (webStep === 2 && immediateDanger === null) {
      setError("Please answer whether anyone is in immediate danger.");
      return;
    }
    if (webStep === 3 && needsPhone && !safeContact.trim()) {
      setError("Enter a safe phone number or choose another contact method.");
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
      setCopied(`${label} copied`);
    } catch {
      setCopied("Copy is unavailable here. Please write the details down.");
    }
  }

  async function analyzeDescription() {
    if (!aiConsent || !description.trim()) {
      setAiError(
        "Check the optional AI consent box and enter or transcribe a description first.",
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
          "AI category assist is unavailable right now. You can select a category manually above.",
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
      setError("Choose a workplace problem category.");
      return;
    }
    if (immediateDanger === null) {
      setError("Please answer whether anyone is in immediate danger.");
      return;
    }
    if (needsPhone && !safeContact.trim()) {
      setError("Enter a safe phone number or choose another contact method.");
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
            ? "Some report details need attention. Check the fields and try again."
            : "We could not submit the report. Please try again.",
        );
        return;
      }
      setResult((await response.json()) as ComplaintCreatedResponse);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("We could not reach the reporting service. Please try again.");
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
              <strong>Report submitted successfully</strong>
              <p>Write down or copy your case code and PIN before leaving.</p>
            </div>
          </div>
          <p className="report-eyebrow">Report submitted</p>
          <h1>Keep these details somewhere safe</h1>
          <p className="report-card-lede">
            You will need both your case code and PIN to check progress. The PIN
            is shown only in this confirmation.
          </p>
          <p className="report-card-lede">
            A caseworker&apos;s written recommendation will appear in Track a
            Case after they review your report.
          </p>
          <div className="case-receipt">
            <div>
              <span>Case code</span>
              <strong className="code">{result.case_code}</strong>
              <button
                type="button"
                className="button button--outline button--small"
                onClick={() => void copyCredential(result.case_code, "Case code")}
              >
                Copy case code
              </button>
            </div>
            {result.pin && (
              <div>
                <span>Private PIN</span>
                <strong className="code">{result.pin}</strong>
                <button
                  type="button"
                  className="button button--outline button--small"
                  onClick={() => void copyCredential(result.pin ?? "", "PIN")}
                >
                  Copy PIN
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
            <h2>What to do next</h2>
            <ol className="report-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Save your details</strong>
                  <p>
                    Write down the case code and PIN, or copy them somewhere
                    private.
                  </p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Track your case</strong>
                  <p>
                    Use Track a Case at any time to see updates and messages
                    from staff.
                  </p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Stay safe</strong>
                  <p>
                    Share only what feels safe. You can remain anonymous
                    throughout.
                  </p>
                </div>
              </li>
            </ol>
          </div>
          <p className="note">
            This service is not an emergency response service. If someone is in
            immediate danger, contact local emergency support if it is safe to
            do so.
          </p>
          <div className="actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => onTrack(result.case_code)}
            >
              Track this report
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={reset}
            >
              Submit another report
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="report-page">
      <header className="report-hero">
        <p className="report-eyebrow">Private reporting</p>
        <h1>Report a workplace problem</h1>
        <p className="report-hero-lede">
          You can report without giving your name, making an account, or
          providing a phone number. Only the category and the immediate-danger
          question are required.
        </p>

        <ul className="assurance-chips" aria-label="Report privacy options">
          <li>No account needed</li>
          <li>PIN-protected follow-up</li>
          <li>Description is optional</li>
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
                    Step {webStep} of {WEB_STEPS.length}
                  </span>
                  <span>{WEB_STEPS[webStep - 1]?.label}</span>
                </div>
                <div className="wizard-progress" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.round((webStep / WEB_STEPS.length) * 100)}%`,
                    }}
                  />
                </div>
                <ol className="wizard-steps" aria-label="Report progress">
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
                        <span className="wizard-step-label">{step.label}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <header className="wizard-head">
                <p className="report-eyebrow">Private web form</p>
                <h2>{WEB_STEPS[webStep - 1]?.title ?? "Report details"}</h2>
                <p className="report-card-lede">
                  {webStep === 1 &&
                    "Choose the closest match. You can explain more in the last step."}
                  {webStep === 2 &&
                    "This helps staff prioritise the report. This site is not an emergency service."}
                  {webStep === 3 &&
                    "You can stay anonymous, or ask for confidential follow-up through a safe channel."}
                  {webStep === 4 &&
                    "Add as much or as little as you like, review the summary, then send."}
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
                      aria-label="What happened?"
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
                              <strong>{item.displayName}</strong>
                              <span>{CATEGORY_HINTS[item.id]}</span>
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
                          <strong>Yes, someone may be in danger</strong>
                          <small>We will treat this report as urgent.</small>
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
                          <strong>No one is in immediate danger</strong>
                          <small>Your report will still be reviewed.</small>
                        </span>
                      </label>
                    </div>
                    <p className="wizard-footnote">
                      If someone is in immediate danger, contact local emergency
                      support as well if it is safe to do so.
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
                          <strong>Stay anonymous</strong>
                          <small>No name, phone number or follow-up.</small>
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
                          <strong>Confidential follow-up</strong>
                          <small>Staff can reply through a safe channel.</small>
                        </span>
                      </label>
                    </div>

                    {needsContact && (
                      <div className="wizard-subpanel">
                        <p className="field-label">
                          How can we contact you safely?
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
                              <strong>{CONTACT_LABELS[method]}</strong>
                            </label>
                          ))}
                        </div>
                        {needsPhone && (
                          <div className="report-field report-field--contact">
                            <label className="field-label" htmlFor="safeContact">
                              Safe phone number
                            </label>
                            <input
                              id="safeContact"
                              type="tel"
                              autoComplete="tel"
                              value={safeContact}
                              onChange={(event) =>
                                setSafeContact(event.target.value)
                              }
                              placeholder="Only if it is safe to contact you"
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
                        <strong>Speak or type — your choice</strong>
                        <p>
                          Add a description if you want. You can skip it and
                          still send your report.
                        </p>
                      </div>
                    </div>

                    <div className="wizard-review-head">
                      <strong>Review your report</strong>
                      <span>Use Change to edit any answer</span>
                    </div>

                    <div className="wizard-review">
                      <div className="review-row">
                        <span>Category</span>
                        <strong>
                          {COMPLAINT_CATEGORIES.find(
                            (item) => item.id === category,
                          )?.displayName ?? "Not chosen"}
                        </strong>
                        <button type="button" onClick={() => setWebStep(1)}>
                          Change
                        </button>
                      </div>
                      <div className="review-row">
                        <span>Immediate danger</span>
                        <strong>
                          {immediateDanger === true ? "Yes" : "No"}
                        </strong>
                        <button type="button" onClick={() => setWebStep(2)}>
                          Change
                        </button>
                      </div>
                      <div className="review-row">
                        <span>Reporting as</span>
                        <strong>
                          {identity === "anonymous"
                            ? "Anonymous"
                            : `Confidential follow-up · ${CONTACT_LABELS[contactMethod]}`}
                        </strong>
                        <button type="button" onClick={() => setWebStep(3)}>
                          Change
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
                      label="Optional: describe what happened (type or tap the microphone)"
                      placeholder="Share only what you feel comfortable including, or tap the microphone to record your voice."
                    />

                    <p className="note">
                      Avoid names or details you do not want stored. Your
                      description is not needed to submit.
                    </p>

                    <div className="report-ai-toggle-bar">
                      <button
                        type="button"
                        className="button button--text button--small"
                        onClick={() => setAiAssistOpen((prev) => !prev)}
                      >
                        {aiAssistOpen
                          ? "Hide optional AI category assist"
                          : "Optional: Suggest a category from description"}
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
                            I agree to send the description above to AI to
                            suggest a category. Avoid names or identifying
                            details.
                          </span>
                        </label>

                        <div className="ai-controls-row">
                          <div className="voice-lang-select">
                            <label htmlFor="report-ai-lang">
                              Response language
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
                              <option value="eng">English (eng)</option>
                              <option value="amh">
                                Amharic — አማርኛ (amh)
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
                              ? "Analyzing..."
                              : "Suggest report category"}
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
                    Back
                  </button>
                  {webStep < WEB_STEPS.length ? (
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={nextWebStep}
                    >
                      Continue
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() => void submit()}
                      disabled={submitting}
                    >
                      {submitting ? "Submitting report..." : "Submit report"}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="report-submit-note">
                  <Lock size={15} aria-hidden="true" />
                  No account needed. You stay in control of your details.
                </p>
              </form>
            </section>

          ) : (
            <section className="report-card phone-card">
              <div className="phone-card-head">
                <div>
                  <p className="report-eyebrow">
                    {channel === "ussd"
                      ? "USSD simulator"
                      : "Voicemail simulator"}
                  </p>
                  <h2>
                    {channel === "ussd"
                      ? "Dial *712# on a basic phone"
                      : "Call 0800 712 712"}
                  </h2>
                </div>
                <span className="phone-live-badge">
                  <i aria-hidden="true" />
                  Live demo
                </span>
              </div>
              <p className="report-card-lede">
                {channel === "ussd"
                  ? "Use the keypad exactly like a basic phone. This runs the real USSD menu and creates a real case."
                  : "Tap call, record or type a message, then send. This creates a real case."}
              </p>

              <PhoneSimulator
                mode={channel}
                onTrack={onTrack}
                onOpenReceipt={setResult}
              />
            </section>
          )}
        </div>

        <aside className="report-rail" aria-label="Choose how to report">
          <p className="rail-eyebrow">Choose how to report</p>
          <div
            className="channel-stack"
            role="tablist"
            aria-label="Reporting channel"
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
                      <strong className="channel-title">{item.title}</strong>
                      <strong className="channel-title channel-title--short">
                        {item.short}
                      </strong>
                      {isActive && (
                        <span className="channel-active-label">Active</span>
                      )}
                    </span>
                    <span className="channel-text">{item.text}</span>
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
              <strong>Private by default</strong>
              <p>
                Stay anonymous, skip the description, and choose if or how staff
                contact you.
              </p>
            </div>
          </div>

          <p className="rail-danger">
            <AlertTriangle size={14} aria-hidden="true" />
            Not an emergency line. If someone is in danger, contact local
            emergency support.
          </p>
        </aside>
      </div>
    </div>
  );
}
