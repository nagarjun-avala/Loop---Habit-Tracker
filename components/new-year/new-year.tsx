"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useHabits } from "@/lib/habits-context";
import { tr } from "@/lib/i18n";
import { useSettings } from "@/lib/settings-context";
import { CARD_SECONDS, cardTime, drawFireworks, scatter, SHOW_SECONDS, type Show } from "./fireworks";

/** The first three days of a year. */
const DAYS = /^(\d{4})-01-0[1-3]$/;

type Step = "played" | "removed";
const keyOf = (account: string) => `loop-new-year:${account}`;
function read(account: string, year: string): Step | null {
  try {
    const [saved, step] = (localStorage.getItem(keyOf(account)) ?? "").split(":");
    return saved === year && (step === "played" || step === "removed") ? step : null;
  } catch {
    return null;
  }
}
function save(account: string, year: string, step: Step) {
  try {
    localStorage.setItem(keyOf(account), `${year}:${step}`);
  } catch {
    /* private window: it lasts until the page is loaded again */
  }
}

/** On Today from 1 to 3 January: fireworks once in this browser, then a card until it is removed. */
export function NewYear() {
  const { today } = useHabits();
  const { user } = useAuth();
  const year = DAYS.exec(today)?.[1];
  return year && user ? <Greeting key={`${user.id} ${year}`} account={user.id} year={year} /> : null;
}

function Greeting({ account, year }: { account: string; year: string }) {
  const { settings } = useSettings();
  const [step, setStep] = React.useState(() => read(account, year));
  // no fireworks for people who asked for less motion, and none over a dialog that is open when the year begins
  const [playing, setPlaying] = React.useState(() => !step && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.querySelector("[role=dialog]"));
  const onStart = React.useCallback(() => save(account, year, "played"), [account, year]);
  const onEnd = React.useCallback(() => setPlaying(false), []);
  if (step === "removed") return null;

  const name = settings.name.trim();
  const words = { title: name ? tr("Happy New Year, {name}", { name }) : tr("Happy New Year"), line: tr("Small things, every day. Welcome to {year}.", { year }) };
  const remove = () => {
    save(account, year, "removed");
    setStep("removed");
  };
  return (
    <>
      <Card {...words} waiting={playing} onRemove={remove} />
      {playing && createPortal(<FullScreen {...words} onStart={onStart} onEnd={onEnd} />, document.body)}
    </>
  );
}

/** Calls `draw` with the seconds since the first picture, until `seconds` have passed. Stands still while the tab is hidden. */
function useClock(on: boolean, seconds: number, draw: (t: number) => void, onEnd?: () => void) {
  React.useEffect(() => {
    if (!on) return;
    let [t, last] = [0, 0];
    let id = requestAnimationFrame(function next(now) {
      t += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      draw(t);
      if (t < seconds) id = requestAnimationFrame(next);
      else onEnd?.();
    });
    return () => cancelAnimationFrame(id);
  }, [on, seconds, draw, onEnd]);
}

function FullScreen({ title, line, onStart, onEnd }: { title: string; line: string; onStart: () => void; onEnd: () => void }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const started = React.useRef(false);
  const draw = React.useCallback((t: number) => {
    if (!canvas.current || !box.current) return;
    if (!started.current) {
      started.current = true;
      onStart();
    }
    const show: Show = innerWidth < innerHeight ? "tall" : "wide";
    drawFireworks(canvas.current, show, t);
    box.current.style.opacity = String(Math.min(1, t / 0.3, Math.max(0, (SHOW_SECONDS - t) / 0.5)));
  }, [onStart]);
  useClock(true, SHOW_SECONDS, draw, onEnd);

  // any key skips it too; Tab and the rest then work as always
  React.useEffect(() => {
    document.addEventListener("keydown", onEnd);
    return () => document.removeEventListener("keydown", onEnd);
  }, [onEnd]);

  // screen readers get the same words from the card
  return (
    <div ref={box} aria-hidden data-testid="new-year-fireworks" onClick={onEnd} style={{ opacity: 0 }} className="new-year-sky fixed inset-0 z-50 cursor-pointer touch-none select-none overflow-hidden text-center text-white">
      <Stars count={28} from={0} depth={36} />
      <Hills className="h-[27%]" />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-6 top-[41%]">
        <p className="font-display text-[40px] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] md:text-6xl">{title}</p>
        <p className="mt-3 text-balance text-lg md:text-xl">{line}</p>
      </div>
      <p className="absolute inset-x-6 bottom-8">{tr("Press anywhere to skip")}</p>
    </div>
  );
}

function Card({ title, line, waiting, onRemove }: { title: string; line: string; waiting: boolean; onRemove: () => void }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const box = React.useRef<HTMLElement>(null);
  const at = React.useRef(0);
  const draw = React.useCallback((t: number) => {
    at.current = matchMedia("(prefers-reduced-motion: reduce)").matches ? CARD_SECONDS : t;
    if (canvas.current) drawFireworks(canvas.current, "card", cardTime(at.current));
  }, []);
  useClock(!waiting, CARD_SECONDS, draw);
  // the picture that stays has to fit again when the card gets another size
  React.useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(() => at.current && canvas.current && drawFireworks(canvas.current, "card", cardTime(at.current)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  return (
    <section ref={box} aria-label={tr("Happy New Year")} className="new-year-sky relative flex min-h-[132px] items-center overflow-hidden rounded-3xl text-white md:min-h-[148px]">
      <Stars count={18} from={62} depth={50} />
      <Hills className="h-[36%]" />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
      <div className="relative w-[64%] py-5 pl-5 md:pl-[30px]">
        <h2 className="text-[23px] font-semibold leading-tight [overflow-wrap:anywhere] md:text-[32px]">{title}</h2>
        <p className="mt-1.5 text-sm md:text-base">{line}</p>
      </div>
      <button type="button" aria-label={tr("Remove this greeting")} onClick={onRemove} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/35 hover:bg-black/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:right-3.5 md:top-3.5">
        <X className="h-5 w-5" aria-hidden />
      </button>
    </section>
  );
}

/** Stars in the upper `depth` percent, from `from` percent of the width to the right edge. */
const Stars = ({ count, from, depth }: { count: number; from: number; depth: number }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <span key={i} aria-hidden className="absolute rounded-full bg-white/70" style={{ left: `${from + scatter(i + 1) * (99 - from)}%`, top: `${scatter(i + 70) * depth}%`, width: i % 3 ? 2.5 : 4, height: i % 3 ? 2.5 : 4 }} />
    ))}
  </>
);

const Hills = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 586 390 258" preserveAspectRatio="none" className={`absolute inset-x-0 bottom-0 w-full ${className}`}>
    <path d="M0 640q110-60 220-18t170-34v256H0z" fill="#3A3560" />
    <path d="M0 700q130-52 240-12t150-28v184H0z" fill="#28294D" />
    <path d="M0 760q120-34 230-8t160-18v110H0z" fill="#181D39" />
  </svg>
);
