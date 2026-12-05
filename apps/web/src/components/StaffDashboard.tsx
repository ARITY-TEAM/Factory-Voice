import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { API_BASE_URL } from "../config";
import {
  LogOut,
  Printer,
  RefreshCw,
  Shield,
  ShieldCheck,
} from "lucide-react";

interface CaseUpdate {
  status: string;
  status_display: string;
  note: string;
  note_category: string;
  note_category_display: string;
  actor: string;
  created_at: string;
}

interface CaseSummary {
  id: number;
  case_code: string;
  category: string;
  category_display: string;
  channel: string;
  channel_display: string;
  identity: string;
  identity_display: string;
  contact_method: string;
  contact_method_display: string;
  immediate_danger: boolean;
  priority: string;
  priority_display: string;
  status: string;
  status_display: string;
  assigned_to: string;
  escalated: boolean;
  is_overdue: boolean;
  report_count: number;
  response_due_at: string;
  created_at: string;
  updated_at: string;
}

interface StaffCase extends CaseSummary {
  description: string;
  safe_contact: string;
  staff_recommendation: string;
  updates: CaseUpdate[];
}

interface DashboardSummary {
  total: number;
  open: number;
  overdue: number;
  unassigned: number;
  escalated: number;
  immediate_danger: number;
  by_status: Record<string, number>;
  by_priority: Record<string, number>;
  by_channel: Record<string, number>;
  recent: CaseSummary[];
}

interface StaffMember {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
}

interface StaffApplicationRecord {
  reference: string;
  full_name: string;
  official_email: string;
  organization: string;
  job_title: string;
  work_contact: string;
  requested_role: string;
  reason: string;
  status: string;
  account_active: boolean;
  submitted_at: string;
  decision_at: string | null;
}

type StaffSection =
  | "cases"
  | "applications"
  | "accounts"
  | "audit";

function formatDateTime(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

async function getCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Could not prepare this action.");
  const data = (await response.json()) as { csrfToken: string };
  return data.csrfToken;
}

export default function StaffDashboard() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [staffUsername, setStaffUsername] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [authServiceError, setAuthServiceError] = useState("");
  const [error, setError] = useState("");
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [escalatedOnly, setEscalatedOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [myCasesOnly, setMyCasesOnly] = useState(false);
  const [selected, setSelected] = useState<StaffCase | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingCases, setLoadingCases] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [isSuperuser, setIsSuperuser] = useState(false);
  const [section, setSection] = useState<StaffSection>("cases");
  const [applications, setApplications] = useState<StaffApplicationRecord[]>([]);
  const [accounts, setAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [audit, setAudit] = useState<Array<Record<string, unknown>>>([]);
  const [adminDataLoading, setAdminDataLoading] = useState(false);
  const [adminDataError, setAdminDataError] = useState("");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState("PENDING");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [noteCategory, setNoteCategory] = useState("general");
  const [applicationActionError, setApplicationActionError] = useState("");
  const [applicationActionNotice, setApplicationActionNotice] = useState("");
  const [activationUrl, setActivationUrl] = useState("");
  const [reviewingApplication, setReviewingApplication] = useState("");
  const [recommendationText, setRecommendationText] = useState("");
  const [savingRecommendation, setSavingRecommendation] = useState(false);

  async function checkSession() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
        credentials: "include",
      });
      if (!response.ok) {
        setAuthServiceError(
          "Could not verify the staff session. Check that the API is running, then refresh.",
        );
        setAuthenticated(false);
        return;
      }
      setAuthServiceError("");
      const session = (await response.json()) as {
        authenticated: boolean;
        is_staff: boolean;
        is_superuser?: boolean;
        username?: string;
      };
      const allowed = session.authenticated && session.is_staff;
      setAuthenticated(allowed);
      setStaffUsername(allowed ? session.username ?? "" : "");
      setIsSuperuser(allowed && Boolean(session.is_superuser));
    } catch {
      setAuthenticated(false);
      setAuthServiceError(
        "Could not reach the staff service. Start the application with `pnpm start`, then refresh.",
      );
    } finally {
      setAuthLoading(false);
    }
  }

  const loadSummary = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/complaints/summary`,
        { credentials: "include" },
      );
      if (!response.ok) {
        setSummary(null);
        return;
      }
      setSummary((await response.json()) as DashboardSummary);
    } catch {
      setSummary(null);
    }
  }, []);

  const loadCases = useCallback(async () => {
    setLoadingCases(true);
    setError("");
    setNotice("");
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    if (channelFilter) params.set("channel", channelFilter);
    if (escalatedOnly) params.set("escalated", "true");
    if (overdueOnly) params.set("overdue", "true");
    if (myCasesOnly) params.set("assigned", "me");
    else if (unassignedOnly) params.set("assigned", "unassigned");
    if (search.trim()) params.set("search", search.trim());
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/complaints${params.size ? `?${params}` : ""}`,
        { credentials: "include" },
      );
      if (!response.ok) {
        setError(
          response.status === 403
            ? "You do not have access to these cases."
            : "Could not load cases. Try refreshing.",
        );
        return;
      }
      const data = (await response.json()) as CaseSummary[];
      setCases(data);
      setSelected((current) =>
        current && data.some((item) => item.case_code === current.case_code)
          ? current
          : null,
      );
    } catch {
      setError("Could not reach the case service. Try refreshing.");
    } finally {
      setLoadingCases(false);
    }
  }, [
    channelFilter,
    escalatedOnly,
    myCasesOnly,
    overdueOnly,
    priorityFilter,
    statusFilter,
    unassignedOnly,
    search,
  ]);

  const loadStaff = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/staff`, {
        credentials: "include",
      });
      if (response.ok) {
        setStaffMembers((await response.json()) as StaffMember[]);
      }
    } catch {
      setStaffMembers([]);
    }
  }, []);

  const loadSuperadminData = useCallback(async () => {
    if (!isSuperuser) return;
    setAdminDataLoading(true);
    setAdminDataError("");
    try {
      const [applicationsResponse, accountsResponse, auditResponse] =
        await Promise.all([
          fetch(`${API_BASE_URL}/api/staff/applications/review`, { credentials: "include" }),
          fetch(`${API_BASE_URL}/api/staff/accounts`, { credentials: "include" }),
          fetch(`${API_BASE_URL}/api/staff/audit`, { credentials: "include" }),
        ]);
      if (!applicationsResponse.ok || !accountsResponse.ok || !auditResponse.ok) {
        throw new Error(
          "Could not load superadmin data. Confirm you are signed in with a superuser account, then refresh.",
        );
      }
      const [applicationData, accountData, auditData] = await Promise.all([
        applicationsResponse.json() as Promise<StaffApplicationRecord[]>,
        accountsResponse.json() as Promise<Array<Record<string, unknown>>>,
        auditResponse.json() as Promise<Array<Record<string, unknown>>>,
      ]);
      setApplications(applicationData);
      setAccounts(accountData);
      setAudit(auditData);
    } catch (loadError) {
      setAdminDataError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load superadmin data. Please refresh.",
      );
    } finally {
      setAdminDataLoading(false);
    }
  }, [isSuperuser]);

  async function decideApplication(reference: string, decision: "approve" | "deny") {
    if (
      decision === "deny" &&
      !window.confirm("Reject this staff application? This cannot be undone.")
    ) {
      return;
    }
    setApplicationActionError("");
    setApplicationActionNotice("");
    setActivationUrl("");
    setReviewingApplication(reference);
    try {
      const csrfToken = await getCsrfToken();
      const response = await fetch(
        `${API_BASE_URL}/api/staff/applications/${encodeURIComponent(reference)}/${decision}`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: "{}",
        },
      );
      if (!response.ok) throw new Error(`Could not ${decision} this application.`);

      if (decision === "approve") {
        const result = (await response.json()) as {
          activation_token?: string;
          activation_expires_at?: string;
        };
        if (!result.activation_token) {
          throw new Error("The account was approved, but no activation link was returned.");
        }
        const link = new URL("/dashboard.html", window.location.origin);
        link.searchParams.set("activate", "1");
        link.searchParams.set("reference", reference);
        link.searchParams.set("token", result.activation_token);
        setActivationUrl(link.toString());
        setApplicationActionNotice(
          `Approved. Share the one-time activation link with the applicant using a verified, secure contact method${result.activation_expires_at ? ` before ${formatDateTime(result.activation_expires_at)}` : ""}.`,
        );
      } else {
        setApplicationActionNotice(`Application ${reference} was rejected.`);
      }

      await loadSuperadminData();
    } catch (actionError) {
      setApplicationActionError(
        actionError instanceof Error ? actionError.message : "The application decision failed.",
      );
    } finally {
      setReviewingApplication("");
    }
  }

  useEffect(() => {
    void checkSession();
  }, []);

  useEffect(() => {
    if (authenticated) {
      void loadCases();
      void loadStaff();
    }
  }, [authenticated, loadCases, loadStaff]);

  useEffect(() => {
    if (authenticated) void loadSummary();
  }, [authenticated, loadSummary]);

  useEffect(() => {
    if (authenticated && isSuperuser) void loadSuperadminData();
  }, [authenticated, isSuperuser, loadSuperadminData]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoginLoading(true);
    try {
      const csrfResponse = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
        credentials: "include",
      });
      if (!csrfResponse.ok) {
        setError("Could not prepare sign-in. Check that the API is running.");
        return;
      }
      const { csrfToken } = (await csrfResponse.json()) as {
        csrfToken: string;
      };
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        setError(
          response.status === 429
            ? "Too many sign-in attempts. Wait a minute, then try again."
            : response.status === 403
              ? "Sign-in was not accepted. Check your username and password, and confirm the account has staff access."
              : "Staff sign-in failed. Try again.",
        );
        return;
      }
      const session = (await response.json()) as {
        username?: string;
        is_superuser?: boolean;
      };
      setStaffUsername(session.username ?? username);
      setIsSuperuser(Boolean(session.is_superuser));
      setAuthenticated(true);
      setAuthServiceError("");
      setPassword("");
    } catch {
      setError("Could not reach the staff service.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function logout() {
    try {
      const csrfResponse = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
        credentials: "include",
      });
      if (!csrfResponse.ok) throw new Error("Could not prepare sign out");
      const { csrfToken } = (await csrfResponse.json()) as {
        csrfToken: string;
      };
      const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRFToken": csrfToken },
      });
      if (!response.ok) throw new Error("Could not sign out");
      setAuthenticated(false);
      setStaffUsername("");
      setCases([]);
      setSummary(null);
      setSelected(null);
    } catch {
      setError("Could not sign out. Please try again.");
    }
  }

  const openCase = useCallback(async (caseCode: string) => {
    setDetailLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/complaints/${caseCode}`,
        { credentials: "include" },
      );
      if (!response.ok) throw new Error();
      const data = (await response.json()) as StaffCase;
      setSelected(data);
      setRecommendationText(data.staff_recommendation);
      setNote("");
    } catch {
      setError("Could not load that case. Try refreshing.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  async function saveRecommendation() {
    if (!selected) return;
    setSavingRecommendation(true);
    setError("");
    setNotice("");
    try {
      const csrfToken = await getCsrfToken();
      const response = await fetch(
        `${API_BASE_URL}/api/admin/complaints/${selected.case_code}/support-recommendations`,
        {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({ recommendation_text: recommendationText }),
        },
      );
      if (!response.ok) {
        throw new Error("Could not save the recommendation.");
      }
      const data = (await response.json()) as StaffCase;
      setSelected(data);
      setRecommendationText(data.staff_recommendation);
      setNotice("Recommendation saved to private case tracking.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the recommendation.",
      );
    } finally {
      setSavingRecommendation(false);
    }
  }

  async function refreshDashboard() {
    const caseCode = selected?.case_code;
    await Promise.all([loadCases(), loadSummary()]);
    if (caseCode) await openCase(caseCode);
  }

  async function updateCase(
    caseCode: string,
    updates: {
      status?: string;
      priority?: string;
      assigned_to?: string;
      escalated?: boolean;
      note?: string;
      note_category?: string;
    },
  ) {
    setSaving(true);
    setError("");
    try {
      const csrfResponse = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
        credentials: "include",
      });
      if (!csrfResponse.ok) throw new Error("Could not prepare update");
      const { csrfToken } = (await csrfResponse.json()) as {
        csrfToken: string;
      };
      const response = await fetch(
        `${API_BASE_URL}/api/admin/complaints/${caseCode}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify(updates),
        },
      );
      if (!response.ok) throw new Error();
      const updated = (await response.json()) as StaffCase;
      setCases((current) =>
        current.map((item) =>
          item.case_code === caseCode ? { ...item, ...updated } : item,
        ),
      );
      setSelected(updated);
      setNotice(
        updates.note
          ? "Note added to the case activity."
          : updates.priority
            ? "Case priority updated."
            : "Case updated.",
      );
      void loadSummary();
    } catch {
      setError("The update could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !note.trim()) return;
    await updateCase(selected.case_code, {
      note: note.trim(),
      note_category: noteCategory,
    });
    setNote("");
  }

  const statCards = summary
    ? [
        { label: "Open cases", value: summary.open, tone: "default" },
        {
          label: "Emergency",
          value: summary.by_priority.emergency ?? 0,
          tone: "danger",
        },
        { label: "Overdue", value: summary.overdue, tone: "warning" },
        { label: "Unassigned", value: summary.unassigned, tone: "default" },
        {
          label: "Resolved",
          value: summary.by_status.resolved ?? 0,
          tone: "success",
        },
      ]
    : [
        { label: "Visible cases", value: cases.length, tone: "default" },
        {
          label: "Escalated",
          value: cases.filter((item) => item.escalated).length,
          tone: "danger",
        },
        {
          label: "Unassigned",
          value: cases.filter((item) => !item.assigned_to).length,
          tone: "default",
        },
      ];

  const hasFilters = Boolean(
    search ||
      statusFilter ||
      priorityFilter ||
      channelFilter ||
      escalatedOnly ||
      overdueOnly ||
      unassignedOnly ||
      myCasesOnly,
  );

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setPriorityFilter("");
    setChannelFilter("");
    setEscalatedOnly(false);
    setOverdueOnly(false);
    setUnassignedOnly(false);
    setMyCasesOnly(false);
  }

  if (authLoading) {
    return (
      <div className="staff-login-page">
        <section className="staff-auth panel" aria-live="polite">
          <div className="staff-login-brand">
            <span className="staff-login-mark" aria-hidden="true">
              <ShieldCheck size={24} />
            </span>
            <span>
              <strong>Factory Voice</strong>
              <small>STAFF WORKSPACE</small>
            </span>
          </div>
          <p>Checking staff session...</p>
        </section>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="staff-login-page">
        <div className="staff-login-intro">
          <div className="staff-login-brand">
            <span className="staff-login-mark" aria-hidden="true">
              <ShieldCheck size={24} />
            </span>
            <span>
              <strong>Factory Voice</strong>
              <small>STAFF WORKSPACE</small>
            </span>
          </div>
          <p className="eyebrow">Case worker access</p>
          <h1>Every report deserves a thoughtful response.</h1>
          <p className="staff-auth-lede">
            Review cases, share clear recommendations, and follow up with care
            while protecting worker privacy.
          </p>
          <div className="staff-login-trust">
            <Shield size={18} aria-hidden="true" />
            <span>Private case access for approved staff</span>
          </div>
        </div>
        <section className="staff-auth staff-auth-card panel">
          <p className="eyebrow">Welcome back</p>
          <h2>Sign in to the case desk</h2>
          <p className="staff-auth-lede">
            Use your approved staff account to continue.
          </p>
          {authServiceError && (
            <p className="message error" role="status">{authServiceError}</p>
          )}
          {import.meta.env.DEV && (
            <p className="staff-login-demo">
              Local demo login: <code>staff</code> / <code>factoryvoice</code>
            </p>
          )}
          <form className="staff-auth-form" onSubmit={(event) => void login(event)}>
            <label htmlFor="staffUsername">Username</label>
            <input
              id="staffUsername"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
            />
            <label htmlFor="staffPassword">Password</label>
            <input
              id="staffPassword"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
            {error && <p className="message error">{error}</p>}
            <button
              type="submit"
              className="button button--primary"
              disabled={loginLoading}
            >
              {loginLoading ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="staff-auth-lede staff-login-apply">
            Need staff access?{" "}
            <a href="/dashboard.html?apply=1">Create a staff account</a>.
          </p>
        </section>
      </div>
    );
  }

  return (
    <section className="staff-dashboard-shell">
      <div className="staff-dashboard">
      {isSuperuser && (
        <nav className="staff-section-nav" aria-label="Dashboard sections">
            <button
              type="button"
              className={section === "applications" ? "active" : ""}
              aria-current={section === "applications" ? "page" : undefined}
              onClick={() => setSection("applications")}
            >
              Staff applications
            </button>
            <button
              type="button"
              className={section === "accounts" ? "active" : ""}
              aria-current={section === "accounts" ? "page" : undefined}
              onClick={() => setSection("accounts")}
            >
              Staff management
            </button>
            <button
              type="button"
              className={section === "audit" ? "active" : ""}
              aria-current={section === "audit" ? "page" : undefined}
              onClick={() => setSection("audit")}
            >
              Audit history
            </button>
        </nav>
      )}
      {section !== "cases" && (
        <div className="staff-admin-session-bar">
          <div>
            <p className="eyebrow">Superadmin workspace</p>
            <strong>{staffUsername}</strong>
          </div>
          <div className="staff-toolbar-actions">
            <button
              type="button"
              className="button button--outline button--small staff-action-button staff-action-button--refresh"
              onClick={() => void loadSuperadminData()}
              disabled={adminDataLoading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {adminDataLoading ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              className="button button--secondary button--small staff-action-button staff-action-button--signout"
              onClick={() => void logout()}
            >
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
      {section === "cases" && (
        <>
      <div className="staff-toolbar">
        <div>
          <p className="eyebrow">Staff dashboard</p>
          <h2>Case management</h2>
          <p className="staff-toolbar-lede">
            Anonymous reports arrive here with private tracking codes, priority
            signals, and response deadlines.
          </p>
        </div>
        <div className="staff-toolbar-actions">
          {staffUsername && <span className="staff-user-label">{staffUsername}</span>}
          <button
            type="button"
            className="button button--outline staff-action-button staff-action-button--refresh"
            onClick={() => void refreshDashboard()}
            disabled={loadingCases}
            title="Refresh dashboard"
          >
            <RefreshCw size={16} aria-hidden="true" />
            <span>{loadingCases ? "Refreshing…" : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="button button--outline staff-action-button staff-action-button--print"
            onClick={() => window.print()}
            title="Print selected case"
          >
            <Printer size={16} aria-hidden="true" />
            <span>Print</span>
          </button>
          <button
            type="button"
            className="button button--secondary staff-action-button staff-action-button--signout"
            onClick={() => void logout()}
            title="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {error && <p className="message error">{error}</p>}

      <div className="dashboard-stats" aria-label="Case overview">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`dashboard-stat dashboard-stat--${card.tone}`}
          >
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </div>
        ))}
      </div>

      <div className="staff-filters">
        <label className="filter-field filter-field--search">
          Search
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Case code, category, worker"
          />
        </label>
        <label className="filter-field">
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="in_review">In review</option>
            <option value="referred">Referred</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label className="filter-field">
          Priority
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="">All priorities</option>
            <option value="emergency">Emergency</option>
            <option value="serious">Serious</option>
            <option value="normal">Normal</option>
          </select>
        </label>
        <label className="filter-field">
          Channel
          <select
            value={channelFilter}
            onChange={(event) => setChannelFilter(event.target.value)}
          >
            <option value="">All channels</option>
            <option value="web">Website</option>
            <option value="ussd">USSD</option>
            <option value="missed_call">Missed call</option>
            <option value="peer">Peer representative</option>
          </select>
        </label>
        <label className="consent-control filter-check" htmlFor="escalatedOnly">
          <input
            id="escalatedOnly"
            type="checkbox"
            checked={escalatedOnly}
            onChange={(event) => setEscalatedOnly(event.target.checked)}
          />
          <span>Escalated</span>
        </label>
        <label className="consent-control filter-check" htmlFor="overdueOnly">
          <input
            id="overdueOnly"
            type="checkbox"
            checked={overdueOnly}
            onChange={(event) => setOverdueOnly(event.target.checked)}
          />
          <span>Overdue</span>
        </label>
        <label className="consent-control filter-check" htmlFor="unassignedOnly">
          <input
            id="unassignedOnly"
            type="checkbox"
            checked={unassignedOnly}
            onChange={(event) => {
              const checked = event.target.checked;
              setUnassignedOnly(checked);
              if (checked) setMyCasesOnly(false);
            }}
          />
          <span>Unassigned</span>
        </label>
        <label className="consent-control filter-check" htmlFor="myCasesOnly">
          <input
            id="myCasesOnly"
            type="checkbox"
            checked={myCasesOnly}
            onChange={(event) => {
              const checked = event.target.checked;
              setMyCasesOnly(checked);
              if (checked) setUnassignedOnly(false);
            }}
          />
          <span>My cases</span>
        </label>
        <button
          type="button"
          className="button button--secondary button--small staff-filter-reset"
          onClick={clearFilters}
          disabled={!hasFilters}
        >
          Clear filters
        </button>
      </div>

      <div className="staff-layout">
        <div className="case-list" aria-busy={loadingCases}>
          {loadingCases ? (
            <p className="empty-state" role="status">
              Loading cases…
            </p>
          ) : (
            cases.map((item) => (
              <button
                type="button"
                key={item.case_code}
                className={
                  `case-row case-row--${item.priority}${selected?.case_code === item.case_code ? " active" : ""}`
                }
                onClick={() => void openCase(item.case_code)}
              >
                <span className="case-row-main">
                  <span className="case-row-heading">
                    <strong>{item.case_code}</strong>
                    {item.is_overdue && (
                      <span className="case-overdue-dot">Overdue</span>
                    )}
                  </span>
                  <small>{item.category_display}</small>
                  <small>
                    {item.assigned_to
                      ? `Assigned to ${item.assigned_to}`
                      : "Unassigned"}{" "}
                    · {item.channel_display}
                  </small>
                </span>
                <span className="case-row-side">
                  <span className={`badge badge--priority-${item.priority}`}>
                    {item.priority_display}
                  </span>
                  <span className="status-pill">{item.status_display}</span>
                </span>
              </button>
            ))
          )}
          {!loadingCases && !cases.length && (
            <p className="empty-state">No cases match this view.</p>
          )}
        </div>

        {detailLoading ? (
          <div className="case-detail empty-detail" role="status">
            Loading case…
          </div>
        ) : selected ? (
          <article className="case-detail">
            <div className="case-detail-heading">
              <div>
                <p className="eyebrow">Case {selected.case_code}</p>
                <h3>{selected.category_display}</h3>
              </div>
              <div className="case-detail-flags">
                {selected.is_overdue && (
                  <span className="status-pill urgent">Overdue</span>
                )}
                {selected.escalated && (
                  <span className="status-pill urgent">Escalated</span>
                )}
              </div>
            </div>
            <div className="meta-badges">
              <span className={`badge badge--priority-${selected.priority}`}>
                {selected.priority_display} priority
              </span>
              <span className="badge">{selected.identity_display}</span>
              <span className="badge badge--muted">
                {selected.channel_display}
              </span>
              {selected.immediate_danger && (
                <span className="badge badge--danger">Immediate danger</span>
              )}
            </div>
            <dl>
              <dt>Reports</dt>
              <dd>{selected.report_count}</dd>
              <dt>Contact method</dt>
              <dd>{selected.contact_method_display}</dd>
              <dt>Reported</dt>
              <dd>{formatDateTime(selected.created_at)}</dd>
              <dt>Response due</dt>
              <dd className={selected.is_overdue ? "overdue-text" : ""}>
                {formatDateTime(selected.response_due_at)}
                {selected.is_overdue ? " · Overdue" : ""}
              </dd>
              <dt>Assigned to</dt>
              <dd>{selected.assigned_to || "Unassigned"}</dd>
            </dl>
            {selected.description && (
              <div className="detail-block">
                <strong>Worker description</strong>
                <p>{selected.description}</p>
              </div>
            )}
            {selected.identity === "confidential" && selected.safe_contact && (
              <div className="detail-block">
                <strong>Safe contact</strong>
                <p>{selected.safe_contact}</p>
              </div>
            )}

            <div className="detail-block case-recommendation-panel">
              <strong>Recommendation for the worker</strong>
              <label className="staff-recommendation-field">
                <textarea
                  value={recommendationText}
                  maxLength={4000}
                  rows={5}
                  placeholder="Write the advice or next steps you want the worker to see in Track a Case."
                  onChange={(event) => setRecommendationText(event.target.value)}
                />
                <small>
                  This text is visible to the worker in PIN-protected case tracking. Do not include internal notes or sensitive details.
                </small>
              </label>
              <div className="staff-action-buttons">
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={savingRecommendation}
                  onClick={() => void saveRecommendation()}
                >
                  {savingRecommendation ? "Saving…" : "Save recommendation"}
                </button>
              </div>
              <p className="staff-toolbar-lede">
                The worker will see this written recommendation in private case tracking. It is not sent automatically.
              </p>
            </div>

            <div className="staff-actions">
              <label>
                Status
                <select
                  value={selected.status}
                  onChange={(event) =>
                    void updateCase(selected.case_code, {
                      status: event.target.value,
                    })
                  }
                >
                  <option value="submitted">Submitted</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="in_review">In review</option>
                  <option value="referred">Referred</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
              <label>
                Priority
                <select
                  value={selected.priority}
                  onChange={(event) =>
                    void updateCase(selected.case_code, {
                      priority: event.target.value,
                    })
                  }
                >
                  <option value="emergency">Emergency</option>
                  <option value="serious">Serious</option>
                  <option value="normal">Normal</option>
                </select>
              </label>
              <label>
                Assigned to
                <select
                  value={selected.assigned_to}
                  onChange={(event) =>
                    void updateCase(selected.case_code, {
                      assigned_to: event.target.value,
                    })
                  }
                >
                  <option value="">Unassigned</option>
                  {staffMembers.map((member) => (
                    <option key={member.id} value={member.username}>
                      {member.first_name || member.last_name
                        ? `${member.first_name} ${member.last_name}`.trim()
                        : member.username}
                    </option>
                  ))}
                </select>
              </label>
              <div className="staff-action-buttons">
                {staffUsername && selected.assigned_to !== staffUsername && (
                  <button
                    type="button"
                    className="button button--outline button--small"
                    disabled={saving}
                    onClick={() =>
                      void updateCase(selected.case_code, {
                        assigned_to: staffUsername,
                      })
                    }
                  >
                    Assign to me
                  </button>
                )}
                <button
                  type="button"
                  className="button button--danger button--small"
                  disabled={saving || selected.escalated}
                  onClick={() =>
                    void updateCase(selected.case_code, {
                      escalated: true,
                      note: "Case escalated by case worker.",
                    })
                  }
                >
                  {selected.escalated ? "Escalated" : "Escalate"}
                </button>
              </div>
            </div>

            {notice && (
              <p className="message" role="status">
                {notice}
              </p>
            )}

            <form
              className="staff-note"
              onSubmit={(event) => void addNote(event)}
            >
              <label htmlFor="case-note-category">Note category</label>
              <select
                id="case-note-category"
                value={noteCategory}
                onChange={(event) => setNoteCategory(event.target.value)}
              >
                <option value="follow_up">Follow-up action</option>
                <option value="contact_attempt">Contact attempt</option>
                <option value="investigation">Investigation update</option>
                <option value="safety">Safety concern</option>
                <option value="general">General case note</option>
              </select>
              <label htmlFor="case-note">Add a case note</label>
              <textarea
                id="case-note"
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Record a follow-up step. Avoid sensitive details."
              />
              <button
                type="submit"
                className="button button--secondary button--small"
                disabled={saving || !note.trim()}
              >
                {saving ? "Saving…" : "Add note"}
              </button>
            </form>

            <div className="activity">
              <h4>Activity</h4>
              {[...selected.updates]
                .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                .map((update, index) => (
                <div
                  key={`${update.created_at}-${index}`}
                  className="activity-row"
                >
                  <strong>{update.status_display}</strong>
                  {update.note_category_display && (
                    <small className="activity-category">{update.note_category_display}</small>
                  )}
                  <p>{update.note}</p>
                  <small>
                    {update.actor} · {formatDateTime(update.created_at)}
                  </small>
                </div>
              ))}
            </div>
          </article>
        ) : (
          <div className="case-detail empty-detail">
            Select a case to review it.
          </div>
        )}
      </div>
      </>
      )}
      {section === "applications" && isSuperuser && (
        <div className="staff-admin-page">
          <p className="eyebrow">Superadmin</p>
          <h2>Staff applications</h2>
          <p className="staff-toolbar-lede">
            Review the applicant’s work details and reason. Approval creates an inactive account; the applicant must
            set a password from the one-time activation link before they can sign in.
          </p>
          <div className="staff-admin-toolbar">
            <label className="filter-field">
              Search applications
              <input
                type="search"
                value={applicationSearch}
                onChange={(event) => setApplicationSearch(event.target.value)}
                placeholder="Name, email, organization, or reference"
              />
            </label>
            <label className="filter-field">
              Status
              <select
                value={applicationStatusFilter}
                onChange={(event) => setApplicationStatusFilter(event.target.value)}
              >
                <option value="PENDING">Pending review</option>
                <option value="APPROVED">Approved</option>
                <option value="DENIED">Rejected</option>
                <option value="">All applications</option>
              </select>
            </label>
            <button
              type="button"
              className="button button--outline button--small"
              onClick={() => void loadSuperadminData()}
              disabled={adminDataLoading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {adminDataLoading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          <div className="dashboard-stats staff-application-stats" aria-label="Staff application overview">
            {(["PENDING", "APPROVED", "DENIED"] as const).map((statusValue) => (
              <button
                type="button"
                key={statusValue}
                className={`dashboard-stat${applicationStatusFilter === statusValue ? " is-selected" : ""}`}
                onClick={() => setApplicationStatusFilter(statusValue)}
                aria-pressed={applicationStatusFilter === statusValue}
              >
                <span>{statusValue === "DENIED" ? "Rejected" : statusValue[0] + statusValue.slice(1).toLowerCase()}</span>
                <strong>
                  {applications.filter((application) => application.status === statusValue).length}
                </strong>
              </button>
            ))}
          </div>
          {adminDataError && <p className="message error" role="alert">{adminDataError}</p>}
          {applicationActionError && (
            <p className="message error" role="alert">{applicationActionError}</p>
          )}
          {applicationActionNotice && (
            <p className="message" role="status">{applicationActionNotice}</p>
          )}
          {activationUrl && (
            <div className="detail-block">
              <strong>One-time activation link</strong>
              <p>Share this link only with the approved applicant through a verified, secure contact method.</p>
              <input
                aria-label="One-time activation link"
                readOnly
                value={activationUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          )}
          {adminDataLoading && !applications.length && (
            <p className="empty-state" role="status">Loading staff applications…</p>
          )}
          {!adminDataLoading && !adminDataError && !applications.length && (
            <p className="empty-state">There are no staff applications yet.</p>
          )}
          {applications
            .filter((item) =>
              !applicationStatusFilter || item.status === applicationStatusFilter,
            )
            .filter((item) => {
              const term = applicationSearch.trim().toLowerCase();
              return !term || [
                item.reference,
                item.full_name,
                item.official_email,
                item.organization,
              ].some((value) => value.toLowerCase().includes(term));
            })
            .map((item) => (
            <div className="detail-block" key={String(item.reference)}>
              <strong>{item.full_name} · {item.reference}</strong>
              <p>{item.organization} · {item.job_title} · {item.requested_role}</p>
              <p>Work email: {item.official_email}</p>
              {item.work_contact && <p>Work contact: {item.work_contact}</p>}
              <p>Submitted: {formatDateTime(item.submitted_at)}</p>
              <p>Reason for access: {item.reason}</p>
              <p>
                Status: {item.status === "DENIED" ? "Rejected" : item.status}
                {item.decision_at ? ` · Decision ${formatDateTime(item.decision_at)}` : ""}
                {item.status === "APPROVED"
                  ? item.account_active
                    ? " · Account active"
                    : " · Waiting for password setup"
                  : ""}
              </p>
              {item.status === "PENDING" && (
                <div className="staff-action-buttons">
                  <button
                    type="button"
                    className="button button--outline button--small"
                    disabled={Boolean(reviewingApplication)}
                    onClick={() => void decideApplication(item.reference, "approve")}
                  >
                    {reviewingApplication === item.reference ? "Reviewing…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--small"
                    disabled={Boolean(reviewingApplication)}
                    onClick={() => void decideApplication(item.reference, "deny")}
                  >
                    Reject
                  </button>
                </div>
              )}
              {item.status === "APPROVED" && !item.account_active && (
                <button
                  type="button"
                  className="button button--outline button--small"
                  disabled={Boolean(reviewingApplication)}
                  onClick={() => void decideApplication(item.reference, "approve")}
                >
                  {reviewingApplication === item.reference
                    ? "Generating link…"
                    : "Generate new activation link"}
                </button>
              )}
            </div>
          ))}
          {!adminDataLoading && !adminDataError && applications.length > 0 &&
            !applications.some((item) => {
              const matchesStatus = !applicationStatusFilter || item.status === applicationStatusFilter;
              const term = applicationSearch.trim().toLowerCase();
              const matchesSearch = !term || [
                item.reference,
                item.full_name,
                item.official_email,
                item.organization,
              ].some((value) => value.toLowerCase().includes(term));
              return matchesStatus && matchesSearch;
            }) && (
              <p className="empty-state">No applications match these filters.</p>
            )}
        </div>
      )}
      {section === "accounts" && isSuperuser && (
        <div className="staff-admin-page"><p className="eyebrow">Superadmin</p><h2>Staff management</h2>
          {accounts.map((item) => (
            <div className="detail-block" key={String(item.id)}>
              <strong>{String(item.username)}</strong>
              <p>{String(item.email)} · {item.is_active ? "Active" : "Inactive"} · {String(item.role)}</p>
              {!item.is_superuser && (
                <button type="button" className="button button--outline button--small" onClick={async () => {
                  const csrf = await fetch(`${API_BASE_URL}/api/auth/csrf`, { credentials: "include" });
                  const { csrfToken } = await csrf.json() as { csrfToken: string };
                  await fetch(`${API_BASE_URL}/api/staff/accounts/${String(item.id)}`, {
                    method: "PATCH", credentials: "include",
                    headers: {"X-CSRFToken": csrfToken, "Content-Type": "application/json"},
                    body: JSON.stringify({is_active: !Boolean(item.is_active), role: "caseworker"}),
                  });
                  await loadSuperadminData();
                }}>{item.is_active ? "Deactivate" : "Activate"}</button>
              )}
            </div>
          ))}
        </div>
      )}
      {section === "audit" && isSuperuser && (
        <div className="staff-admin-page"><p className="eyebrow">Superadmin</p><h2>Audit history</h2>
          {audit.map((item) => (
            <div className="activity-row" key={String(item.id)}>
              <strong>{String(item.action)}</strong>
              <small>{String(item.actor)} · {String(item.created_at)}</small>
            </div>
          ))}
        </div>
      )}
      </div>
    </section>
  );
}
