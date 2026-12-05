import { ArrowRight, ShieldCheck } from "lucide-react";

import Reveal from "./Reveal";

interface FinalCtaProps {
  onSupport: () => void;
}

export default function FinalCta({ onSupport }: FinalCtaProps) {
  return (
    <section className="final-cta">
      <div className="final-cta-orb final-cta-orb--one" aria-hidden="true" />
      <div className="final-cta-orb final-cta-orb--two" aria-hidden="true" />
      <div className="site-container">
        <Reveal className="final-cta-inner">
          <span className="final-cta-icon" aria-hidden="true">
            <ShieldCheck />
          </span>
          <span className="final-cta-eyebrow">Safe. Confidential. Independent.</span>
          <h2>Your Rights. Our Support.</h2>
          <p>
            Every worker deserves to be heard. Take the first step toward a safer and more respectful workplace.
          </p>
          <button type="button" className="btn btn--light" onClick={onSupport}>
            Get Support
            <ArrowRight aria-hidden="true" />
          </button>
          <span className="final-cta-note">Web · USSD</span>
        </Reveal>
      </div>
    </section>
  );
}
