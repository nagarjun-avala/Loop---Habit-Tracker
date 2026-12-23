import { tr } from "@/lib/i18n";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#2F6B4F" />
      <path d="M47 32A15 15 0 1 1 32 17" fill="none" stroke="#F6F4EE" strokeWidth="7" strokeLinecap="round" />
      <circle cx="42.6" cy="21.4" r="4" fill="#9FD3B4" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-[22px] font-semibold">{tr("Loop")}</span>
    </div>
  );
}
