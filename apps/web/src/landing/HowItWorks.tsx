import { PROCESS_STEPS } from "./content";
import Reveal from "./Reveal";

export default function HowItWorks() {
  return (
    <section className="process" id="how-it-works">
      <div className="site-container section-pad">
        <Reveal className="section-head section-head--center">
          <span className="eyebrow">How It Works</span>
          <h2>A Simple Process, Real Support</h2>
          <p>From reporting to resolution, we guide you every step of the way.</p>
        </Reveal>

        <Reveal className="process-track" delay={80}>
          <div className="process-line" aria-hidden="true" />
          {PROCESS_STEPS.map(({ number, icon: Icon, title, description }) => (
            <article className="process-step" key={number}>
              <div className="process-marker">
                <Icon aria-hidden="true" />
                <span className="process-number">{number}</span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
