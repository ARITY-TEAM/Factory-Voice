import { useEffect, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import type { ComplaintStatusResponse } from "@hear-me/shared";

import { API_BASE_URL } from "../config";
import { useLanguage } from "../LanguageContext";
import "./report.css";

interface TrackCaseProps {
  initialCode?: string;
}

function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export default function TrackCase({ initialCode = "" }: TrackCaseProps) {
  const { t } = useLanguage();
  const [caseCode, setCaseCode] = useState(initialCode);
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<ComplaintStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialCode) setCaseCode(initialCode);
  }, [initialCode]);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);
    if (!/^\d{8}$/.test(caseCode.trim()) || !/^\d{4}$/.test(pin.trim())) {
      setError(t("Enter the 8-digit case code and 4-digit PIN."));
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_code: caseCode.trim(),
          pin: pin.trim(),
        }),
      });
      if (!response.ok) {
        setError(
          response.status === 404
            ? t("We could not find a report with those details. Check the code and PIN and try again.")
            : t("We could not check the report right now. Please try again."),
        );
        return;
      }
      setResult((await response.json()) as ComplaintStatusResponse);
    } catch {
      setError(t("We could not reach the tracking service. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="report-page report-page--track">
      <header className="report-hero report-hero--compact">
        <p className="report-eyebrow">{t("Private case follow-up")}</p>
        <h1>{t("Track your report")}</h1>
        <p className="report-hero-lede">
          {t("Enter the case code and PIN you received after submitting your report. Keep both private.")}
        </p>
      </header>

      <div className="report-layout">
        <section className="report-card track-panel">
          <h2>{t("Enter your case details")}</h2>
          <p className="report-card-lede">
            {t("Both the 8-digit case code and the 4-digit PIN are needed to see updates.")}
          </p>

          <form className="report-form track-form" onSubmit={(event) => void lookup(event)}>
            <div className="report-field">
              <label className="field-label" htmlFor="caseCode">
                {t("8-digit case code")}
              </label>
              <input
                id="caseCode"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                pattern="[0-9]{8}"
                value={caseCode}
                onChange={(event) =>
                  setCaseCode(event.target.value.replace(/\D/g, "").slice(0, 8))
                }
                placeholder={t("For example, 12345678")}
                required
              />
            </div>

            <div className="report-field">
              <label className="field-label" htmlFor="pin">
                {t("4-digit PIN")}
              </label>
              <input
                id="pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                pattern="[0-9]{4}"
                value={pin}
                onChange={(event) =>
                  setPin(event.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder={t("Enter the PIN from your receipt")}
                required
              />
            </div>

            {error && (
              <p className="message error" role="alert">
                {error}
              </p>
            )}

            <div className="report-submit">
              <button
                type="submit"
                className="button button--primary"
                disabled={loading}
              >
                {loading ? t("Checking report...") : t("Check status")}
              </button>
              <p className="report-submit-note">
                <Lock size={15} aria-hidden="true" />
                {t("Private lookup. No account needed.")}
              </p>
            </div>
          </form>

          {result && (
            <div className="case-status" aria-live="polite">
              <div className="status-heading">
                <div>
                  <span className="status-label">{t("Report status")}</span>
                  <strong className="status-pill">{result.status_display}</strong>
                </div>
                <div className="status-heading-badges">
                  <span className={`badge badge--priority-${result.priority}`}>
                    {result.priority_display} priority
                  </span>
                  {result.escalated && (
                    <strong className="status-pill urgent">{t("Escalated")}</strong>
                  )}
                </div>
              </div>
              <dl className="status-details">
                <dt>{t("Case code")}</dt>
                <dd>{result.case_code}</dd>
                <dt>{t("Category")}</dt>
                <dd>{result.category_display}</dd>
                <dt>{t("Reports filed")}</dt>
                <dd>{result.report_count}</dd>
                <dt>{t("Submitted")}</dt>
                <dd>{formatDateTime(result.created_at)}</dd>
                <dt>{t("Last updated")}</dt>
                <dd>{formatDateTime(result.updated_at)}</dd>
              </dl>
              <p>{result.message}</p>
              <section
                className="track-staff-recommendation"
                aria-labelledby="track-staff-recommendation-heading"
                aria-live="polite"
              >
                <h3 id="track-staff-recommendation-heading">
                  {t("Recommendation from the caseworker")}
                </h3>
                {result.staff_recommendation.trim() ? (
                  <p>{result.staff_recommendation}</p>
                ) : (
                  <p className="track-recommendation-pending">
                    {t("A caseworker has not added a recommendation yet. Please check back later.")}
                  </p>
                )}
              </section>
              <p className="note">
                {t("This page shows case status only. It does not display private notes or contact details.")}
              </p>
              <button
                type="button"
                className="button button--outline button--small"
                onClick={() => {
                  setResult(null);
                  setError("");
                  setPin("");
                }}
              >
                {t("Check another report")}
              </button>
            </div>
          )}
        </section>

        <aside className="report-aside" aria-label={t("Tracking help")}>
          <section className="report-aside-card report-aside-card--soft">
            <span className="report-aside-icon">
              <Lock size={20} aria-hidden="true" />
            </span>
            <h3>{t("Keep it private")}</h3>
            <p>
              {t("Never share your PIN. Staff will not ask for it in a message, and it is only shown on your receipt.")}
            </p>
          </section>
          <section className="report-aside-card">
            <p className="report-aside-eyebrow">{t("Lost your details?")}</p>
            <p>
              {t("If you cannot find your case code or PIN, submit a new report and save the new details somewhere safe.")}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
