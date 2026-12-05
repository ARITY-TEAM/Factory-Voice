import { PROCESS_STEPS } from "./content";
import Reveal from "./Reveal";
import { useLanguage } from "../LanguageContext";

export default function HowItWorks() {
  const { t } = useLanguage();
  return (
    <section className="process" id="how-it-works">
      <div className="site-container section-pad">
        <Reveal className="section-head section-head--center">
          <span className="eyebrow">{t("How It Works")}</span>
          <h2>{t("A Simple Process, Real Support")}</h2>
          <p>{t("From reporting to resolution, we guide you every step of the way.")}</p>
        </Reveal>

        <Reveal className="process-track" delay={80}>
          <div className="process-line" aria-hidden="true" />
          {PROCESS_STEPS.map(({ number, icon: Icon, title, description }) => (
            <article className="process-step" key={number}>
              <div className="process-marker">
                <Icon aria-hidden="true" />
                <span className="process-number">{number}</span>
              </div>
              <h3>{t(title)}</h3>
              <p>{t(description)}</p>
            </article>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
