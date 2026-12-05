import { ArrowRight, ArrowUpRight, LockKeyhole, ShieldCheck, Smartphone } from "lucide-react";

import Reveal from "./Reveal";
import { useLanguage } from "../LanguageContext";

interface HeroProps {
  onReport: () => void;
  onTrack: () => void;
}

export default function Hero({ onReport, onTrack }: HeroProps) {
  const { t } = useLanguage();
  return (
    <section className="hero hero--cover" id="home">
      <div className="hero-backdrop" aria-hidden="true">
        <img
          src="/images/hero.png"
          alt=""
          className="hero-backdrop-image"
        />
        <div className="hero-backdrop-shade" />
      </div>

      <div className="site-container hero-cover-content">
        <Reveal className="hero-copy hero-copy--cover">
          <span className="hero-badge">
            <ShieldCheck aria-hidden="true" />
            {t("Safe")} <span aria-hidden="true">•</span> {t("Confidential")} <span aria-hidden="true">•</span> {t("Independent")}
          </span>

          <h1>
            <span className="hero-title-line">{t("Every Worker")}</span>
            <span className="hero-accent">
              <span className="hero-title-line">{t("Deserves to")}</span>
              <span className="hero-title-line">{t("Be Heard.")}</span>
            </span>
          </h1>

          <p className="hero-description">
            {t("A Safe and Confidential Platform for Factory Workers in Ethiopia to Report Workplace Problems, Get Support, and Track Their Cases.")}
          </p>

          <div className="hero-actions">
            <button type="button" className="btn btn--primary" onClick={onReport}>
              {t("Report a Case")}
              <ArrowRight aria-hidden="true" />
            </button>
            <button type="button" className="btn btn--ghost" onClick={onTrack}>
              {t("Track Your Case")}
              <ArrowUpRight aria-hidden="true" />
            </button>
          </div>

          <p className="hero-trust">
            <span className="hero-trust-icon" aria-hidden="true">
              <LockKeyhole />
            </span>
            {t("Every worker deserves to be heard.")}
          </p>
        </Reveal>
      </div>

      <div className="site-container hero-cover-trust">
        <Reveal className="hero-trust-strip" delay={220}>
          <div>
            <ShieldCheck aria-hidden="true" />
            <span><strong>{t("Confidential by design")}</strong> {t("Your identity is protected.")}</span>
          </div>
          <div>
            <LockKeyhole aria-hidden="true" />
            <span><strong>{t("Private case code")}</strong> {t("Follow up on your own terms.")}</span>
          </div>
          <div>
            <Smartphone aria-hidden="true" />
            <span><strong>{t("Multiple channels")}</strong> {t("Web and USSD.")}</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
