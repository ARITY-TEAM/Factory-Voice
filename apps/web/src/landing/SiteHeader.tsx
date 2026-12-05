
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";

import { useTheme } from "../ThemeContext";
import { useLanguage } from "../LanguageContext";
import Brand from "./Brand";

export type NavKey =
  | "home"
  | "how"
  | "about"
  | "support"
  | "track"
  | "faqs"
  | "none";

interface SiteHeaderProps {
  activeNav: NavKey;
  isHome: boolean;
  menuOpen: boolean;
  apiStatus: string;
  onToggleMenu: () => void;
  onGoHome: () => void;
  onSection: (id: string) => void;
  onReport: () => void;
  onTrack: () => void;
  onSupport: () => void;
}

interface NavLink {
  key: Exclude<NavKey, "none">;
  label: string;
  action: () => void;
}

export default function SiteHeader({
  activeNav,
  isHome,
  menuOpen,
  onToggleMenu,
  onGoHome,
  onSection,
  onReport,
  onTrack,
  onSupport,
}: SiteHeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const links: NavLink[] = [
    { key: "home", label: t("Home"), action: onGoHome },
    { key: "how", label: t("How It Works"), action: () => onSection("how-it-works") },
    { key: "about", label: t("About"), action: () => onSection("mission") },
    { key: "support", label: t("Support"), action: onSupport },
    { key: "track", label: t("Track a Case"), action: onTrack },
    { key: "faqs", label: t("FAQs"), action: () => onSection("faqs") },
  ];

  const isTransparent = isHome && !isScrolled && !menuOpen;
  const showHeaderActions = !isHome || isScrolled;

  return (
    <header
      className={`site-header ${isTransparent ? "is-transparent" : "is-scrolled"}`}
    >
      <div className="site-container site-header-inner">
        <Brand onClick={onGoHome} tone={isTransparent ? "light" : "dark"} />

        <nav className="site-nav" aria-label={t("Main navigation")}>
          {links.filter((link) => link.key !== "support" && link.key !== "track").map((link) => (
            <button
              key={link.key}
              type="button"
              className={activeNav === link.key ? "is-active" : ""}
              onClick={link.action}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="site-header-actions">
          {showHeaderActions && (
            <>
              <button
                type="button"
                className="site-header-shortcut"
                onClick={onTrack}
              >
                {t("Track a Case")}
              </button>
              <button type="button" className="site-cta" onClick={onReport}>
                {t("Report a Case")}
                <ArrowUpRight aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            className="site-theme-toggle"
            onClick={toggleTheme}
            aria-label={t(theme === "dark" ? "Switch to light theme" : "Switch to dark theme")}
            title={t(theme === "dark" ? "Switch to light theme" : "Switch to dark theme")}
          >
            {theme === "dark" ? (
              <Sun aria-hidden="true" />
            ) : (
              <Moon aria-hidden="true" />
            )}
          </button>

          <label className="visually-hidden" htmlFor="site-language">
            {t("Switch language")}
          </label>
          <div className="site-language-control">
            <select
              id="site-language"
              className="site-language-select"
              value={language}
              onChange={(event) => setLanguage(event.target.value as "en" | "am")}
              aria-label={t(language === "en" ? "Switch to Amharic" : "Switch to English")}
            >
              <option value="en">English</option>
              <option value="am">አማርኛ</option>
            </select>
            <span className="site-language-initial" aria-hidden="true">
              {language === "en" ? "E" : "አ"}
            </span>
          </div>

          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="site-mobile-menu"
            onClick={onToggleMenu}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            <span className="visually-hidden">
              {t(menuOpen ? "Close navigation" : "Open navigation")}
            </span>
          </button>
        </div>
      </div>

      <div
        id="site-mobile-menu"
        className={menuOpen ? "site-mobile is-open" : "site-mobile"}
      >
        <nav className="site-mobile-nav" aria-label={t("Mobile navigation")}>
          {links.map((link) => (
            <button
              key={link.key}
              type="button"
              className={activeNav === link.key ? "is-active" : ""}
              onClick={link.action}
            >
              <span>{link.label}</span>
              <ArrowUpRight aria-hidden="true" />
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="site-cta site-mobile-cta"
          onClick={onReport}
        >
          {t("Report a Case")}
          <ArrowUpRight aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
