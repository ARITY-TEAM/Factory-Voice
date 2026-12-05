import { useLanguage } from "../LanguageContext";

interface BrandProps {
  onClick?: () => void;
  tone?: "dark" | "light";
  className?: string;
}

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.2 19.5 6.5v5.1c0 4.3-3.1 7.8-7.5 9.2-4.4-1.4-7.5-4.9-7.5-9.2V6.5L12 3.2Z" />
        <path d="M9 12.8v-1.6M12 14.8V8.5M15 12.8v-1.6" />
      </svg>
    </span>
  );
}

export default function Brand({ onClick, tone = "dark", className = "" }: BrandProps) {
  const { t } = useLanguage();
  const content = (
    <>
      <BrandMark />
      <span className={`brand-copy brand-copy--${tone}`}>
        <strong>Factory Voice</strong>
        <small>HEAR ME</small>
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={`brand ${className}`.trim()} onClick={onClick} aria-label={t("Factory Voice home")}>
        {content}
      </button>
    );
  }

  return <div className={`brand ${className}`.trim()}>{content}</div>;
}
