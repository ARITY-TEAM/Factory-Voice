import { useEffect, useState } from "react";

import ReportForm from "./components/ReportForm";
import SupportExplorer from "./components/SupportExplorer";
import TrackCase from "./components/TrackCase";
import { API_BASE_URL } from "./config";
import LandingPage from "./landing/LandingPage";
import SiteFooter from "./landing/SiteFooter";
import SiteHeader, { type NavKey } from "./landing/SiteHeader";
import { useLanguage } from "./LanguageContext";

type View = "home" | "about" | "report" | "track" | "support" | "contact" | "how" | "faqs";

const VIEWS: View[] = [
  "home",
  "about",
  "report",
  "track",
  "support",
  "contact",
  "how",
  "faqs",
];

const HOME_SECTIONS = ["home", "benefits", "how-it-works", "mission", "faqs"];

function readViewFromHash(): View {
  const hash = (window.location.hash.slice(1) || "").toLowerCase();
  if (hash === "how-it-works" || hash === "how") return "how";
  if (hash === "faqs" || hash === "faq") return "faqs";
  return VIEWS.includes(hash as View) ? (hash as View) : "home";
}

function scrollToSection(id: string) {
  if (id === "home") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const element = document.getElementById(id);
  if (element) element.scrollIntoView({ behavior: "smooth", block: "start" });
}

function App() {
  const { t } = useLanguage();
  const [view, setView] = useState<View>(readViewFromHash);
  const [trackCode, setTrackCode] = useState("");
  const [apiStatus, setApiStatus] = useState("Checking service");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const [supportFabExpanded, setSupportFabExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Health check failed");
        return response.json();
      })
      .then((data: { status?: string }) => {
        if (active) {
          setApiStatus(data.status === "ok" ? "Service online" : "Service unavailable");
        }
      })
      .catch(() => {
        if (active) setApiStatus("Service unavailable");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleBackNavigation = () => {
      setView(readViewFromHash());
      setMenuOpen(false);
    };
    window.addEventListener("popstate", handleBackNavigation);
    window.addEventListener("hashchange", handleBackNavigation);
    return () => {
      window.removeEventListener("popstate", handleBackNavigation);
      window.removeEventListener("hashchange", handleBackNavigation);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (view !== "home") return;

    const sections = HOME_SECTIONS.map((id) => document.getElementById(id)).filter(
      (element): element is HTMLElement => element !== null,
    );
    if (!sections.length) return;

    const updateActiveSection = () => {
      const activationPoint = window.innerHeight * 0.35;
      const active = sections.reduce((current, section) => {
        return section.getBoundingClientRect().top <= activationPoint ? section : current;
      }, sections[0]);
      setActiveSection(active.id);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [view]);

  const navigate = (nextView: View) => {
    const hashTarget = nextView === "how" ? "how-it-works" : nextView;
    if (readViewFromHash() !== nextView) {
      window.history.pushState({ view: nextView }, "", `#${hashTarget}`);
    }
    setView(nextView);
    setMenuOpen(false);
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
  };

  const goHomeTop = () => {
    setMenuOpen(false);
    setActiveSection("home");
    if (view !== "home") {
      window.history.pushState({ view: "home" }, "", "#home");
      setView("home");
    }
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
  };

  const goHomeSection = (sectionId: string) => {
    const needsRender = view !== "home";
    setMenuOpen(false);
    setActiveSection(sectionId);
    if (needsRender) {
      window.history.pushState({ view: "home" }, "", "#home");
      setView("home");
    }
    if (needsRender || menuOpen) {
      window.setTimeout(() => scrollToSection(sectionId), 120);
      return;
    }
    scrollToSection(sectionId);
  };

  const openTrack = (caseCode: string) => {
    setTrackCode(caseCode);
    navigate("track");
  };

  const activeNav: NavKey =
    view === "support"
      ? "support"
      : view === "about"
        ? "about"
        : view === "how"
          ? "how"
          : view === "faqs"
            ? "faqs"
            : view === "home"
              ? activeSection === "mission"
                ? "about"
                : activeSection === "how-it-works"
                  ? "how"
                  : activeSection === "faqs"
                    ? "faqs"
                    : "home"
              : "none";

  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("Skip to content")}
      </a>

      <SiteHeader
        activeNav={activeNav}
        isHome={view === "home"}
        menuOpen={menuOpen}
        apiStatus={apiStatus}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        onGoHome={goHomeTop}
        onSection={goHomeSection}
        onReport={() => navigate("report")}
        onTrack={() => navigate("track")}
        onSupport={() => navigate("support")}
      />

      <main id="main-content">
        {view === "home" && (
          <LandingPage
            onReport={() => navigate("report")}
            onTrack={() => navigate("track")}
            onSupport={() => navigate("support")}
            onLearnMore={() => navigate("about")}
          />
        )}

        {view === "about" && (
          <section className="fv-page fv-page--about">
            <div className="fv-page-inner fv-page-inner--about">
              <p className="fv-eyebrow">{t("About Factory Voice")}</p>
              <h1>{t("Speak up safely, on your terms.")}</h1>
              <p className="fv-page-lede">
                {t("Factory Voice (HEAR ME) is a reporting and case-follow-up platform concept for workplace concerns. It helps workers report without an account and follow up privately with a case reference and PIN.")}
              </p>

              <div className="fv-about-grid">
                <article className="fv-about-card">
                  <span className="fv-about-number">01</span>
                  <h2>{t("Choose how to report")}</h2>
                  <p>
                    {t("Share a concern through the web form, or explore the USSD and voicemail reporting experiences. You can choose a concern category, say whether anyone is in immediate danger, and add an optional description.")}
                  </p>
                </article>
                <article className="fv-about-card">
                  <span className="fv-about-number">02</span>
                  <h2>{t("Decide what to share")}</h2>
                  <p>
                    {t("You can submit anonymously without an account or phone number, or request confidential follow-up using a contact method you consider safe. Share only information you feel comfortable providing.")}
                  </p>
                </article>
                <article className="fv-about-card">
                  <span className="fv-about-number">03</span>
                  <h2>{t("Follow up with your case details")}</h2>
                  <p>
                    {t("After a report is submitted, save the case code and PIN. Use both on the Track a Case page to check its status without creating an account. Keep your PIN private.")}
                  </p>
                </article>
                <article className="fv-about-card">
                  <span className="fv-about-number">04</span>
                  <h2>{t("Explore support options")}</h2>
                  <p>
                    {t("Browse the support directory by need. Optional voice or text assistance can suggest categories in English or Amharic, while manual browsing remains available.")}
                  </p>
                </article>
              </div>

              <aside className="fv-about-notice">
                <h2>{t("A prototype, not an emergency service")}</h2>
                <p>
                  {t("Factory Voice is a prototype. The support directory may contain example entries that need verification, and live USSD access requires a configured provider. If someone is in immediate danger, contact local emergency services.")}
                </p>
              </aside>

              <div className="fv-page-actions">
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => navigate("report")}>
                  {t("Report a Case")}
                </button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={goHomeTop}>
                  {t("Back to Home")}
                </button>
              </div>
            </div>
          </section>
        )}

        {view === "how" && (
          <section className="fv-page">
            <div className="fv-page-inner">
              <p className="fv-eyebrow">{t("How It Works")}</p>
              <h1>{t("A simple process, real support.")}</h1>
              <p className="fv-page-lede">
                {t("From reporting to resolution, Factory Voice guides you every step with privacy in mind.")}
              </p>
              <div className="fv-page-actions">
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => navigate("report")}>
                  {t("Report a Case")}
                </button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={goHomeTop}>
                  {t("Back to Home")}
                </button>
              </div>
            </div>
          </section>
        )}

        {view === "faqs" && (
          <section className="fv-page">
            <div className="fv-page-inner">
              <p className="fv-eyebrow">{t("FAQs")}</p>
              <h1>{t("Frequently asked questions")}</h1>
              <p className="fv-page-lede">
                {t("Common questions about confidentiality, tracking, and support. Visit the home page for a fuller FAQ section.")}
              </p>
              <div className="fv-page-actions">
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => navigate("report")}>
                  {t("Report a Case")}
                </button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => goHomeSection("faqs")}>
                  {t("Read FAQs")}
                </button>
              </div>
            </div>
          </section>
        )}

        {view === "report" && (
          <div className="fv-content-shell">
            <ReportForm onTrack={openTrack} />
          </div>
        )}
        {view === "track" && (
          <div className="fv-content-shell">
            <TrackCase initialCode={trackCode} />
          </div>
        )}
        {view === "support" && (
          <div className="fv-content-shell">
            <SupportExplorer />
          </div>
        )}
        {view === "contact" && (
          <section className="fv-page">
            <div className="fv-page-inner">
              <p className="fv-eyebrow">{t("Contact")}</p>
              <h1>{t("Choose the support you need.")}</h1>
              <p className="fv-page-lede">
                {t("This prototype does not include a public inbox. Use Report a Case, Track your case, or explore support options.")}
              </p>
              <div className="fv-page-actions">
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => navigate("report")}>
                  {t("Report a Case")}
                </button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => navigate("support")}>
                  {t("Find Support")}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter className={view === "about" ? "site-footer--hidden" : undefined} />

      <button
        type="button"
        className={`support-fab ${supportFabExpanded ? "is-expanded" : ""}`}
        aria-expanded={supportFabExpanded}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") setSupportFabExpanded(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setSupportFabExpanded(false);
        }}
        onFocus={() => setSupportFabExpanded(true)}
        onBlur={() => setSupportFabExpanded(false)}
        onClick={() => {
          if (supportFabExpanded) {
            navigate("support");
          } else {
            setSupportFabExpanded(true);
          }
        }}
      >
        <span className="support-fab-icon" aria-hidden="true">?</span>
        <span className="support-fab-label">{t("Support")}</span>
      </button>
    </>
  );
}

export default App;
