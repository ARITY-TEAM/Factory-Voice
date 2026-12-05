import Benefits from "./Benefits";
import Faq from "./Faq";
import FinalCta from "./FinalCta";
import Hero from "./Hero";
import HowItWorks from "./HowItWorks";
import Mission from "./Mission";

interface LandingPageProps {
  onReport: () => void;
  onTrack: () => void;
  onSupport: () => void;
  onLearnMore: () => void;
}

export default function LandingPage({ onReport, onTrack, onSupport, onLearnMore }: LandingPageProps) {
  return (
    <div className="landing">
      <Hero onReport={onReport} onTrack={onTrack} />
      <Benefits />
      <HowItWorks />
      <Mission onLearnMore={onLearnMore} />
      <Faq onReport={onReport} />
      <FinalCta onSupport={onSupport} />
    </div>
  );
}
