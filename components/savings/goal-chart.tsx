"use client";

import { useEffect, useRef, useState } from "react";
import { formatDay, formatDayMonth, formatMonthShort, formatRegion } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { daysBetween, nextOn } from "@/lib/repeat";
import type { GoalView } from "@/lib/savings";
import { tr } from "@/lib/i18n";

const H = 240, LEFT = 52, RIGHT = 14, TOP = 24, BOTTOM = 26;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
type Point = { date: string; saved: number };

/** The amounts still to come, up to the target: each scheduled one when there are few enough to draw, else one straight line. */
function projection({ goal, today }: GoalView): { points: Point[]; steps: boolean } {
  const { saved, finishOn } = goal.status;
  if (!finishOn || goal.finished) return { points: [], steps: false };
  const points: Point[] = [{ date: today, saved }];
  const s = goal.schedule;
  if (s?.next) {
    let have = saved;
    for (let d: string | null = s.next; d && have < goal.target && points.length <= 60; d = nextOn(s.rule, addDays(d, 1))) {
      have = Math.min(goal.target, have + s.amount);
      points.push({ date: d, saved: have });
    }
    if (have >= goal.target) return { points, steps: true };
  }
  return { points: [points[0]!, { date: finishOn, saved: goal.target }], steps: false };
}

/** Saved over time as steps, the target as a line, and where the goal is heading. */
export function GoalChart({ view }: { view: GoalView }) {
  const { goal, days, today, currency } = view;
  // drawn at its real width, so the labels keep their size on a phone
  const box = useRef<HTMLDivElement>(null);
  const [W, setWidth] = useState(720);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  // the closing withdrawal would drop a finished goal to zero: stop the line at its best instead
  const past = goal.finished ? days.filter((d) => d.date < goal.finished!.on || d.saved > 0) : days;
  const until = goal.finished?.on ?? today;
  const ahead = projection(view);
  const start = past[0]?.date ?? goal.startedOn;
  const from = start < goal.startedOn ? start : goal.startedOn;
  const ends = [until, ...(goal.finished ? [] : [ahead.points.at(-1)?.date, goal.date])].filter((d): d is string => !!d).sort();
  // a finish decades away would squash everything saved so far: the view stops at four times the history (at least two years)
  const limit = addDays(until, Math.max(730, daysBetween(from, until) * 4));
  const last = ends.at(-1)! > limit ? limit : ends.at(-1)!;
  const span = Math.max(14, daysBetween(from, last));
  const x = (d: string) => LEFT + (W - LEFT - RIGHT) * Math.min(1, daysBetween(from, d) / span);
  const top = Math.max(goal.target, ...past.map((d) => d.saved)) * 1.06;
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / top);
  const compact = (minor: number) => (minor / 100).toLocaleString(formatRegion(), { style: "currency", currency, currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 1 });

  const now = goal.finished ? (past.at(-1)?.saved ?? 0) : goal.status.saved;
  let line = `M${x(from)} ${y(0)}`;
  for (const p of past) line += `H${x(p.date).toFixed(1)}V${y(p.saved).toFixed(1)}`;
  line += `H${x(until).toFixed(1)}`;
  const area = `${line}V${y(0)}H${x(from)}Z`;
  const visible = ahead.points.filter((p) => p.date <= last);
  let dotted = "";
  visible.forEach((p, i) => (dotted += i === 0 ? `M${x(p.date).toFixed(1)} ${y(p.saved).toFixed(1)}` : ahead.steps ? `H${x(p.date).toFixed(1)}V${y(p.saved).toFixed(1)}` : `L${x(p.date).toFixed(1)} ${y(p.saved).toFixed(1)}`));
  const finish = visible.length > 1 && visible.length === ahead.points.length ? visible.at(-1)! : null;

  // month labels: about six (fewer when narrow), on the first of a month, with the year when the view covers more than one
  const first = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1;
  const months = Math.max(1, Math.ceil(span / 30.44));
  const step = Math.max(1, Math.ceil(months / Math.min(6, Math.floor((W - LEFT) / 60))));
  const ticks: { date: string; label: string }[] = [];
  for (let i = first + 1; i <= first + months + 1; i += step) {
    const date = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`;
    if (daysBetween(from, date) <= span) ticks.push({ date, label: months > 18 ? `${formatMonthShort(date.slice(0, 7))} ’${date.slice(2, 4)}` : formatMonthShort(date.slice(0, 7)) });
  }
  if (!ticks.length) ticks.push({ date: from, label: formatDayMonth(from) });
  const goalDay = !goal.finished && goal.date && goal.date <= last ? goal.date : null;
  const label = [
    tr("Saved over time: {saved} of {target}", { saved: formatMoney(now, currency), target: formatMoney(goal.target, currency) }),
    goal.status.finishOn && tr("on course for {date}", { date: formatDay(goal.status.finishOn) }),
  ].filter(Boolean).join(", ");

  return (
    <div ref={box} className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={label}>
        {[0, 0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(goal.target * f)} y2={y(goal.target * f)} className="stroke-border" />
            <text x={LEFT - 8} y={y(goal.target * f) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">{compact(goal.target * f)}</text>
          </g>
        ))}
        <line x1={LEFT} x2={W - RIGHT} y1={y(goal.target)} y2={y(goal.target)} strokeDasharray="5 4" strokeWidth={1.5} className="stroke-primary dark:stroke-success" />
        <text x={LEFT + 4} y={y(goal.target) - 7} fontSize="11.5" fontWeight="600" className="fill-primary dark:fill-success">{tr("Target {goal}", { goal: formatMoney(goal.target, currency) })}</text>
        {goalDay && (
          <>
            <line x1={x(goalDay)} x2={x(goalDay)} y1={y(goal.target)} y2={y(0)} strokeDasharray="2 3" className="stroke-muted-foreground" />
            <text x={x(goalDay) - 6} y={y(0) - 8} textAnchor={x(goalDay) < LEFT + 128 ? "start" : "end"} dx={x(goalDay) < LEFT + 128 ? 12 : 0} fontSize="11.5" className="fill-muted-foreground">{tr("Your date, {date}", { date: formatDayMonth(goalDay) })}</text>
          </>
        )}
        <path d={area} className="fill-primary dark:fill-success" opacity={0.13} />
        <path d={line} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-primary dark:stroke-success" />
        {dotted && <path d={dotted} fill="none" strokeWidth={2} strokeDasharray="3 4" className="stroke-primary dark:stroke-success" />}
        {finish && <circle cx={x(finish.date)} cy={y(finish.saved)} r={5} strokeWidth={2} className="fill-card stroke-primary dark:stroke-success"><title>{formatDay(finish.date)}</title></circle>}
        <circle cx={x(until)} cy={y(now)} r={5.5} strokeWidth={2} className="fill-primary stroke-card dark:fill-success"><title>{formatDay(until)}</title></circle>
        {ticks.map((t) => <text key={t.date} x={Math.min(W - RIGHT - 14, Math.max(LEFT + 10, x(t.date)))} y={H - 6} textAnchor="middle" fontSize="11.5" className="fill-muted-foreground">{t.label}</text>)}
      </svg>
    </div>
  );
}
