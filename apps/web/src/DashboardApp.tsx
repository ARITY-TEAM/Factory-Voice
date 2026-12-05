import StaffApplication from "./components/StaffApplication";
import StaffActivation from "./components/StaffActivation";
import StaffDashboard from "./components/StaffDashboard";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "./ThemeContext";

export default function DashboardApp() {
  const { theme, toggleTheme } = useTheme();
  const isApplicationPage = window.location.pathname.toLowerCase().startsWith("/applystaff");
  const query = new URLSearchParams(window.location.search);
  const isApplicationQuery = query.get("apply") === "1";
  const isActivationPage = query.get("activate") === "1";

  return (
    <div className="dashboard-entry-layout">
      <header className="dashboard-entry-header">
        <a href="/dashboard.html" className="dashboard-entry-brand">
          <span className="dashboard-entry-mark" aria-hidden="true">
            <ShieldCheck size={22} />
          </span>
          <span className="dashboard-entry-brand-copy">
            <strong>Factory Voice</strong>
            <small>Staff workspace</small>
          </span>
        </a>
        <button
          type="button"
          className="dashboard-theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
          <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
      </header>
      <main className="dashboard-entry-main">
        {isActivationPage ? (
          <StaffActivation />
        ) : isApplicationPage || isApplicationQuery ? (
          <StaffApplication />
        ) : (
          <StaffDashboard />
        )}
      </main>
    </div>
  );
}
