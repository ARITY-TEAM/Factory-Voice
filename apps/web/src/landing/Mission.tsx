import { ArrowUpRight, LifeBuoy, LockKeyhole, ShieldCheck } from "lucide-react";

import Reveal from "./Reveal";

interface MissionProps {
  onLearnMore: () => void;
}

const points = [
  { icon: ShieldCheck, text: "Protect workers' rights." },
  { icon: LockKeyhole, text: "Provide confidential reporting." },
  { icon: LifeBuoy, text: "Connect workers with appropriate support." },
];

export default function Mission({ onLearnMore }: MissionProps) {
  return (
    <section className="mission" id="mission">
      <div className="mission-backdrop">
        <img
          src="/images/hero2.png"
          alt="Two Ethiopian women working together in a garment factory"
          className="mission-image"
        />
      </div>

      <div className="site-container mission-grid">
        <Reveal className="mission-copy" delay={100}>
          <span className="eyebrow">Our Mission</span>
          <h2>Together for Dignity at Work</h2>
          <p className="mission-description">
            Factory Voice works to protect workers' dignity and well-being by providing a safer, more accessible way to
            report workplace concerns and receive support.
          </p>

          <ul className="mission-list">
            {points.map(({ icon: Icon, text }) => (
              <li key={text}>
                <span className="mission-check" aria-hidden="true"><Icon /></span>
                {text}
              </li>
            ))}
          </ul>

          <button type="button" className="btn btn--outline" onClick={onLearnMore}>
            Learn More
            <ArrowUpRight aria-hidden="true" />
          </button>
        </Reveal>
      </div>
    </section>
  );
}
