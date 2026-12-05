import { BENEFITS } from "./content";
import Reveal from "./Reveal";
import { useLanguage } from "../LanguageContext";

export default function Benefits() {
  const { t } = useLanguage();
  return (
    <section className="benefits" id="benefits">
      <div className="site-container site-container--wide section-pad">
        <Reveal className="section-head section-head--center">
          <span className="eyebrow">{t("Why Factory Voice")}</span>
          <h2>{t("Your Safety. Your Voice. Your Rights.")}</h2>
          <p>{t("Practical, private support designed around the realities of factory work.")}</p>
        </Reveal>

        <Reveal className="benefit-grid" delay={80}>
          {BENEFITS.map(({ icon: Icon, title, description }, index) => (
            <article className="benefit-card" key={title}>
              <span className="benefit-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="benefit-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{t(title)}</h3>
              <p>{t(description)}</p>
            </article>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
