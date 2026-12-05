import { useState, type FormEvent } from "react";
import { BadgeCheck, LockKeyhole } from "lucide-react";

import { API_BASE_URL } from "../config";

export default function StaffActivation() {
  const query = new URLSearchParams(window.location.search);
  const reference = query.get("reference") ?? "";
  const token = query.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activated, setActivated] = useState(false);
  const [activatedUsername, setActivatedUsername] = useState("");

  async function activate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!reference || !token) {
      setError("This activation link is incomplete. Ask the superadmin for a new link.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/staff/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference,
          activation_token: token,
          password,
        }),
      });

      if (!response.ok) {
        setError(
          response.status === 400
            ? "This activation link is invalid, expired, or already used. Contact the superadmin for help."
            : "Could not activate the account. Please try again.",
        );
        return;
      }

      const result = (await response.json()) as { username: string };
      setActivatedUsername(result.username);
      setActivated(true);
      setPassword("");
      setConfirmPassword("");
    } catch {
      setError("Could not reach the staff service. Check the connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="staff-access-page staff-activation-page">
      <header className="staff-access-heading">
        <p className="eyebrow">{activated ? "Account ready" : "Approved staff account"}</p>
        <h1>{activated ? "Your account is active" : "Finish setting up your account"}</h1>
        <p>
          {activated
            ? "Your secure staff access is ready. Use your username and the password you chose to sign in."
            : "Create a password using your secure activation link. Your username will be shown when activation is complete."}
        </p>
      </header>

      <section className="staff-auth panel staff-access-card">
        <div className="staff-access-card-heading">
          <span className="staff-access-card-icon">
            {activated
              ? <BadgeCheck size={19} aria-hidden="true" />
              : <LockKeyhole size={19} aria-hidden="true" />}
          </span>
          <p className="eyebrow">{activated ? "Activation complete" : "Secure activation"}</p>
        </div>
        <h2>{activated ? "Sign in to your staff workspace" : "Choose your password"}</h2>

        {error && <p className="message error" role="alert">{error}</p>}

        {activated ? (
          <div className="staff-activation-confirmation" role="status">
            <div className="staff-activation-username">
              <span>Your username</span>
              <strong>{activatedUsername}</strong>
            </div>
            <p>At sign in, enter this username and the password you just created.</p>
            <a className="button button--primary" href="/dashboard.html">
              Continue to staff sign in
            </a>
          </div>
        ) : (
          <>
            <div className="staff-access-help">
              <LockKeyhole size={18} aria-hidden="true" />
              <p>This link is private and can only activate the staff account approved for you. Never share it.</p>
            </div>
            <form
              className="staff-auth-form staff-access-form"
              onSubmit={(event) => void activate(event)}
            >
              <label htmlFor="activationPassword">
                New password
                <input
                  id="activationPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <label htmlFor="activationPasswordConfirm">
                Confirm new password
                <input
                  id="activationPasswordConfirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
              <p className="staff-access-form-note">
                Use at least 10 characters. Your password is never shown or sent by email.
              </p>
              <button type="submit" className="button button--primary" disabled={submitting}>
                {submitting ? "Activating account…" : "Activate account"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
