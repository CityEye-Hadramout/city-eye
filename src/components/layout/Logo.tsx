import { Link } from "@tanstack/react-router";
import { APP_CONFIG } from "@/config/app";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <span className={`relative grid place-items-center rounded-xl bg-gradient-signal shadow-glow ${className}`}>
      <svg viewBox="0 0 32 32" className="size-[70%] text-primary-foreground" fill="none" aria-hidden>
        <path d="M3 16c3.5-6 8-9 13-9s9.5 3 13 9c-3.5 6-8 9-13 9s-9.5-3-13-9Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="4.5" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="1.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={APP_CONFIG.nameAr}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight">{APP_CONFIG.nameAr}</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-primary">City Eye</span>
      </span>
    </Link>
  );
}
