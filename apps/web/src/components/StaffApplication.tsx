import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { API_BASE_URL } from "../config";

interface SubmittedApplication {
  reference: string;
  status_access_token: string;
  submitted_at: string;
}

export default function StaffApplication() {
  const [submitted, setSubmitted] = useState<SubmittedApplication | null>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusResult, setStatusResult] = useState<Record<string, unknown> | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatusResult(null);
    setSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = Object.fromEntries(form.entries());
    try {
      const csrf = await fetch(`${API_BASE_URL}/api/auth/csrf`, { credentials: "include" });
      if (!csrf.ok) throw new Error("Could not prepare the application.");
      const { csrfToken } = await csrf.json() as { csrfToken: string };
      const response = await fetch(`${API_BASE_URL}/api/staff/applications`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setError(
          response.status === 409
            ? "A pending application already exists for this email."
            : "Could not submit the application. Check the details and try again.",
        );
        return;
      }
      setSubmitted((await response.json()) as SubmittedApplication);
      formElement.reset();
    } catch {
      setError("Could not reach the application service.");
    } finally {
      setSubmitting(false);
    }
  }

  async function checkStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecking(true);
    setError("");
    setStatusResult(null);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`${API_BASE_URL}/api/staff/applications/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: form.get("reference"),
          status_access_token: form.get("status_access_token"),
        }),
      });
      if (!response.ok) {
        setError("The application reference or status token was not accepted.");
        return;
      }
      setStatusResult((await response.json()) as Record<string, unknown>);
    } catch {
      setError("Could not check the application.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="staff-access-page">
      <header className="staff-access-heading">
        <p className="eyebrow">Staff access</p>
        <h1>Create a staff account</h1>
        <p>
          Request secure access to the Factory Voice staff workspace. Every
          request is reviewed before an account is activated.
        </p>
      </header>

      <ol className="staff-access-steps" aria-label="Staff account setup steps">
        <li className="is-current">
          <span className="staff-access-step-icon"><ClipboardList size={18} aria-hidden="true" /></span>
          <span><strong>1. Apply</strong><small>Share your work details</small></span>
        </li>
        <li>
          <span className="staff-access-step-icon"><ShieldCheck size={18} aria-hidden="true" /></span>
          <span><strong>2. Review</strong><small>Wait for approval</small></span>
        </li>
        <li>
          <span className="staff-access-step-icon"><LockKeyhole size={18} aria-hidden="true" /></span>
          <span><strong>3. Activate</strong><small>Set a password and sign in</small></span>
        </li>
      </ol>

      <div className="staff-access-grid">
        <section className="staff-auth panel staff-access-card">
          <div className="staff-access-card-heading">
            <span className="staff-access-card-icon"><ClipboardList size={19} aria-hidden="true" /></span>
            <p className="eyebrow">Staff application</p>
          </div>
          <h2>{submitted ? "Your request is in review" : "Tell us about your role"}</h2>
          <p className="staff-auth-lede">
            {submitted
              ? "Save your reference and private status token. You’ll need both to check your application."
              : "Provide your official work details so an administrator can review your request."}
          </p>

          {error && <p className="message error" role="alert">{error}</p>}

          {submitted ? (
            <div className="staff-access-success" role="status">
              <BadgeCheck size={22} aria-hidden="true" />
              <div className="staff-access-success-content">
                <strong>Application submitted</strong>
                <p>
                  A superadmin must approve your request before an account is
                  created. If approved, you’ll receive a secure link to set
                  your password. After activation, sign in with the username
                  provided and your new password.
                </p>
                <dl>
                  <div><dt>Application reference</dt><dd>{submitted.reference}</dd></div>
                </dl>
                <label className="staff-access-token">
                  Private status token
                  <input
                    readOnly
                    value={submitted.status_access_token}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </label>
                <small>Keep this token private. It is required to check your application status.</small>
              </div>
            </div>
          ) : (
            <form
              className="staff-auth-form staff-access-form"
              onSubmit={(event) => void submit(event)}
            >
              <div className="staff-access-form-grid">
                <label htmlFor="applicationFullName">
                  Full name
                  <input id="applicationFullName" name="full_name" required maxLength={200} autoComplete="name" />
                </label>
                <label htmlFor="applicationWorkEmail">
                  Official work email
                  <input id="applicationWorkEmail" name="official_email" type="email" required maxLength={254} autoComplete="email" />
                </label>
                <label htmlFor="applicationOrganization">
                  Organization or institution
                  <input id="applicationOrganization" name="organization" required maxLength={200} autoComplete="organization" />
                </label>
                <label htmlFor="applicationJobTitle">
                  Job title or professional role
                  <input id="applicationJobTitle" name="job_title" required maxLength={200} />
                </label>
                <label htmlFor="applicationRole">
                  Requested access role
                  <select id="applicationRole" name="requested_role" required defaultValue="caseworker">
                    <option value="caseworker">Caseworker</option>
                  </select>
                </label>
                <label htmlFor="applicationWorkContact">
                  Work contact number <span className="staff-access-optional">(optional)</span>
                  <input id="applicationWorkContact" name="work_contact" maxLength={120} autoComplete="tel" />
                </label>
                <label className="staff-access-form-wide" htmlFor="applicationReason">
                  Why do you need staff access?
                  <textarea id="applicationReason" name="reason" required maxLength={2000} rows={4} />
                </label>
              </div>
              <button className="button button--primary staff-access-submit" type="submit" disabled={submitting}>
                {submitting ? "Submitting request…" : "Submit for approval"}
                {!submitting && <ArrowRight size={17} aria-hidden="true" />}
              </button>
              <p className="staff-access-form-note">
                Submitting this form does not create an active account. Access is granted only after approval.
              </p>
            </form>
          )}
        </section>

        <aside className="staff-access-side">
          <section className="staff-auth panel staff-access-card staff-access-status-card">
            <div className="staff-access-card-heading">
              <span className="staff-access-card-icon"><BadgeCheck size={19} aria-hidden="true" /></span>
              <p className="eyebrow">Already applied?</p>
            </div>
            <h2>Check your status</h2>
            <p className="staff-auth-lede">
              Use the reference and private token shown after you submitted your application.
            </p>
            <form className="staff-auth-form staff-access-form" onSubmit={(event) => void checkStatus(event)}>
              <label htmlFor="applicationReference">
                Application reference
                <input id="applicationReference" name="reference" required autoComplete="off" />
              </label>
              <label htmlFor="applicationStatusToken">
                Private status token
                <input id="applicationStatusToken" name="status_access_token" required autoComplete="off" />
              </label>
              <button className="button button--outline" type="submit" disabled={checking}>
                {checking ? "Checking…" : "Check application"}
              </button>
            </form>
            {statusResult && (
              <div className="staff-access-status-result" role="status">
                <strong>{String(statusResult.status)}</strong>
                <p>{String(statusResult.explanation)}</p>
              </div>
            )}
          </section>

          <div className="staff-access-help">
            <LockKeyhole size={18} aria-hidden="true" />
            <p>
              Your password is chosen only after approval through a secure
              activation link. We never ask you to include a password in this
              application.
            </p>
          </div>
          <a className="staff-access-back" href="/dashboard.html">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to staff sign in
          </a>
        </aside>
      </div>
    </div>
  );
}
