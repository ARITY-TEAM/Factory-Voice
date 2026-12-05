interface SiteFooterProps {
  className?: string;
}

export default function SiteFooter({ className }: SiteFooterProps) {
  return <footer className={`site-footer ${className ?? ""}`} aria-hidden="true" />;
}
