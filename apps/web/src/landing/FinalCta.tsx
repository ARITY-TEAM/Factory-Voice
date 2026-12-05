import { ArrowRight, ShieldCheck } from "lucide-react";

import Reveal from "./Reveal";
import { useLanguage } from "../LanguageContext";

interface FinalCtaProps {
  onSupport: () => void;
}

export default function FinalCta({ onSupport }: FinalCtaProps) {
  const { t } = useLanguage();
  return (
    <section className="final-cta">
      <div className="final-cta-orb final-cta-orb--one" aria-hidden="true" />
      <div className="final-cta-orb final-cta-orb--two" aria-hidden="true" />
      <div className="site-container">
        <Reveal className="final-cta-inner">
          <span className="final-cta-icon" aria-hidden="true">
            <ShieldCheck />
          </span>
          <span className="final-cta-eyebrow">{t("Safe. Confidential. Independent.")}</span>
          <h2>{t("Your Rights. Our Support.")}</h2>
          <p>
            {t("Every worker deserves to be heard. Take the first step toward a safer and more respectful workplace.")}
          </p>
          <button type="button" className="btn btn--light" onClick={onSupport}>
            {t("Get Support")}
            <ArrowRight aria-hidden="true" />
          </button>
          <span className="final-cta-note">{t("Web · USSD")}</span>
        </Reveal>
      </div>
    </section>
  );
}
