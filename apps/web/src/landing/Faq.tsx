import { ArrowRight, Plus } from "lucide-react";

import { FAQS } from "./content";
import Reveal from "./Reveal";
import { useLanguage } from "../LanguageContext";

interface FaqProps {
  onReport: () => void;
}

export default function Faq({ onReport }: FaqProps) {
  const { t } = useLanguage();
  return (
    <section className="faq" id="faqs">
      <div className="site-container faq-grid">
        <Reveal className="faq-intro">
          <span className="eyebrow">{t("FAQs")}</span>
          <h2>{t("Clear answers, before you take the first step.")}</h2>
          <p>
            {t("Your privacy and safety come first. Here are answers to some of the questions workers ask most often.")}
          </p>
          <button type="button" className="btn btn--primary" onClick={onReport}>
            {t("Report a Case")}
            <ArrowRight aria-hidden="true" />
          </button>
        </Reveal>

        <Reveal className="faq-list" delay={100}>
          {FAQS.map((item) => (
            <details className="faq-item" key={item.question}>
              <summary>
                <span>{t(item.question)}</span>
                <span className="faq-icon" aria-hidden="true"><Plus /></span>
              </summary>
              <p>{t(item.answer)}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
