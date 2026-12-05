import { ArrowRight, ArrowUpRight, LockKeyhole, ShieldCheck, Smartphone } from "lucide-react";

import Reveal from "./Reveal";

interface HeroProps {
  onReport: () => void;
  onTrack: () => void;
}

export default function Hero({ onReport, onTrack }: HeroProps) {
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
            Safe <span aria-hidden="true">•</span> Confidential <span aria-hidden="true">•</span> Independent
          </span>

          <h1>
            <span className="hero-title-line">Every Worker</span>
            <span className="hero-accent">
              <span className="hero-title-line">Deserves to</span>
              <span className="hero-title-line">Be Heard.</span>
            </span>
          </h1>

          <p className="hero-description">
            A Safe and Confidential Platform for Factory Workers in Ethiopia to Report Workplace Problems, Get Support,
            and Track Their Cases.
          </p>

          <div className="hero-actions">
            <button type="button" className="btn btn--primary" onClick={onReport}>
              Report a Case
              <ArrowRight aria-hidden="true" />
            </button>
            <button type="button" className="btn btn--ghost" onClick={onTrack}>
              Track Your Case
              <ArrowUpRight aria-hidden="true" />
            </button>
          </div>

          <p className="hero-trust">
            <span className="hero-trust-icon" aria-hidden="true">
              <LockKeyhole />
            </span>
            Every worker deserves to be heard.
          </p>
        </Reveal>
      </div>

      <div className="site-container hero-cover-trust">
        <Reveal className="hero-trust-strip" delay={220}>
          <div>
            <ShieldCheck aria-hidden="true" />
            <span><strong>Confidential by design</strong> Your identity is protected.</span>
          </div>
          <div>
            <LockKeyhole aria-hidden="true" />
            <span><strong>Private case code</strong> Follow up on your own terms.</span>
          </div>
          <div>
            <Smartphone aria-hidden="true" />
            <span><strong>Multiple channels</strong> Web and USSD.</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
