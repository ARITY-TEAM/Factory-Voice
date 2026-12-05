import { BENEFITS } from "./content";
import Reveal from "./Reveal";

export default function Benefits() {
  return (
    <section className="benefits" id="benefits">
      <div className="site-container site-container--wide section-pad">
        <Reveal className="section-head section-head--center">
          <span className="eyebrow">Why Factory Voice</span>
          <h2>Your Safety. Your Voice. Your Rights.</h2>
          <p>Practical, private support designed around the realities of factory work.</p>
        </Reveal>

        <Reveal className="benefit-grid" delay={80}>
          {BENEFITS.map(({ icon: Icon, title, description }, index) => (
            <article className="benefit-card" key={title}>
              <span className="benefit-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="benefit-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
