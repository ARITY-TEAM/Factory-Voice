
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";

import { useTheme } from "../ThemeContext";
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
    { key: "home", label: "Home", action: onGoHome },
    { key: "how", label: "How It Works", action: () => onSection("how-it-works") },
    { key: "about", label: "About", action: () => onSection("mission") },
    { key: "support", label: "Support", action: onSupport },
    { key: "track", label: "Track a Case", action: onTrack },
    { key: "faqs", label: "FAQs", action: () => onSection("faqs") },
  ];

  const isTransparent = isHome && !isScrolled && !menuOpen;
  const showHeaderActions = !isHome || isScrolled;

  return (
    <header
      className={`site-header ${isTransparent ? "is-transparent" : "is-scrolled"}`}
    >
      <div className="site-container site-header-inner">
        <Brand onClick={onGoHome} tone={isTransparent ? "light" : "dark"} />

        <nav className="site-nav" aria-label="Main navigation">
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
                Track a Case
              </button>
              <button type="button" className="site-cta" onClick={onReport}>
                Report a Case
                <ArrowUpRight aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            className="site-theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? (
              <Sun aria-hidden="true" />
            ) : (
              <Moon aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="site-mobile-menu"
            onClick={onToggleMenu}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            <span className="visually-hidden">
              {menuOpen ? "Close navigation" : "Open navigation"}
            </span>
          </button>
        </div>
      </div>

      <div
        id="site-mobile-menu"
        className={menuOpen ? "site-mobile is-open" : "site-mobile"}
      >
        <nav className="site-mobile-nav" aria-label="Mobile navigation">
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
          Report a Case
          <ArrowUpRight aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
