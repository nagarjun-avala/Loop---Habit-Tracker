import { useId } from "react";
import { tr } from "@/lib/i18n";

/**
 * The Loop mark, an L written in one looping line, as in app/icon.svg. With `writing` the line writes itself, over and
 * over (globals.css).
 */
export function LogoMark({ className = "h-8 w-8", writing = false }: { className?: string; writing?: boolean }) {
  const shade = `loop-mark-${useId().replace(/\W/g, "")}`; // its own id: a page can hold several marks, some of them hidden
  const line = { fill: "none", strokeWidth: 92, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 1 } as const;
  return (
    <svg viewBox="0 0 1024 1024" className={className} aria-hidden>
      <defs>
        <linearGradient id={shade} gradientUnits="userSpaceOnUse" x1="470" y1="620" x2="600" y2="330">
          <stop stopColor="#9FD3B4" />
          <stop offset="1" stopColor="#F6F4EE" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="256" fill="#2F6B4F" />
      <g className={writing ? "loop-write" : undefined}>
        <path {...line} d="M286 700C470 650 666 440 656 288C648 160 512 160 466 330" stroke={`url(#${shade})`} />
        {/* the gap where the line passes over itself */}
        <path d="M466 330C410 540 404 826 550 826C630 826 692 772 732 694" fill="none" stroke="#2F6B4F" strokeWidth="150" strokeDasharray="0 150 270 2000" />
        <path {...line} d="M656 288C648 160 512 160 466 330C410 540 404 826 550 826C630 826 692 772 732 694" stroke="#F6F4EE" />
      </g>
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
