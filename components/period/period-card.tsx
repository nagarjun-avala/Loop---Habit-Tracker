"use client";

import * as React from "react";
import { Droplet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SectionError } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatShortDate } from "@/lib/calendar";
import { formatRange } from "@/lib/format";
import { tr, trn } from "@/lib/i18n";
import { notify } from "@/lib/notify";
import { daysBetween, DOCTOR_LINES, MAX_PERIOD_NOTE, noteOn, periodOn, type PeriodAnswer, type PeriodDayNote, type PeriodOverview } from "@/lib/period";
import { DateDialog } from "./date-dialog";
import { FlowPicker, PeriodCalendar, PeriodIcon, PrivateLine, SymptomChips } from "./parts";

const quiet = "min-h-10 rounded-md text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The day of the cycle a date is on, or null before the first period. */
function cycleDay(data: PeriodOverview, date: string) {
  const start = data.periods.filter((p) => p.start <= date).at(-1)?.start;
  return start ? daysBetween(start, date) + 1 : null;
}

function estimateLine({ usualCycle: u }: PeriodOverview) {
  if (u.from === "given") return tr("An estimate from the cycle length you gave. It gets closer as you log.");
  if (u.from === "default") return tr("A first guess from a 28-day cycle. It gets closer as you log.");
  return u.shortest === u.longest
    ? tr("An estimate from your last {count} cycles, each {days} days long.", { count: u.count, days: u.days })
    : tr("An estimate from your last {count} cycles, {from} to {to} days long.", { count: u.count, from: u.shortest!, to: u.longest! });
}

function Headline({ small, big, children }: { small?: string; big: string; children?: React.ReactNode }) {
  return (
    <div>
      {small && <p className="text-sm text-muted-foreground">{small}</p>}
      <p className="font-display text-[26px] font-bold leading-tight">{big}</p>
      {children}
    </div>
  );
}

/** Between periods: when the next one is likely, or that it is late. */
function Waiting({ data }: { data: PeriodOverview }) {
  const { next, today, settings } = data;
  if (!next) {
    const day = cycleDay(data, today);
    if (day !== null && !settings.predict) return <Headline big={tr("Day {n} of your cycle", { n: day })} />;
    return <Headline big={tr("No period logged yet")}><p className="mt-1 text-sm text-muted-foreground">{tr("Log one to see when the next is likely.")}</p></Headline>;
  }
  const left = daysBetween(today, next.date);
  if (today > next.to) {
    return (
      <Headline big={tr("Later than expected")}>
        <p className="mt-1 text-[15px]">{trn(-left, "It was likely around {date}, {n} day ago.", "It was likely around {date}, {n} days ago.", { date: formatShortDate(next.date) })}</p>
        <p className="mt-1 text-sm text-muted-foreground">{tr("Cycles often shift by a few days.")}</p>
      </Headline>
    );
  }
  const when = left > 0 ? trn(left, "In {n} day.", "In {n} days.") : tr("Any day now.");
  return (
    <Headline small={tr("Next period")} big={tr("Around {date}", { date: formatShortDate(next.date) })}>
      <p className="mt-1 text-[15px]">{when} {tr("Most likely {range}.", { range: formatRange(next.from, next.to) })}</p>
      <p className="mt-1 text-sm text-muted-foreground">{estimateLine(data)}</p>
    </Headline>
  );
}

function NoteField({ value, onSave }: { value: string; onSave: (note: string | null) => void }) {
  const [text, setText] = React.useState(value);
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{tr("Note")} <span className="font-normal text-muted-foreground">{tr("Optional")}</span></label>
      <div className="mt-2 flex items-start gap-2">
        <textarea id={id} rows={1} maxLength={MAX_PERIOD_NOTE} value={text} onChange={(e) => setText(e.target.value)}
          className="min-h-11 w-full resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        {text.trim() !== value && <Button type="button" variant="outline" onClick={() => (setText(text.trim()), onSave(text.trim() || null))}>{tr("Save note")}</Button>}
      </div>
    </div>
  );
}

/** The Period tab on Today. Give it `key={date}`, so it opens on the day being looked at. */
export function PeriodCard({ date }: { date: string }) {
  const { user } = useAuth();
  const [data, setData] = React.useState<PeriodOverview>();
  const [failed, setFailed] = React.useState(false);
  const [day, setDay] = React.useState(date);
  const [asking, setAsking] = React.useState<"start" | "end" | null>(null);

  // Taps can come faster than answers: each shows at once, they are sent one after the other, and only the last answer is used.
  const now = React.useRef<PeriodOverview>(undefined);
  const line = React.useRef<Promise<unknown>>(Promise.resolve());
  const waiting = React.useRef(0);
  const show = React.useCallback((next: PeriodOverview) => {
    now.current = next;
    setData(next);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    api.get<PeriodAnswer>("/period").then((d) => { if (!cancelled) { setFailed(!d.settings); if (d.settings) show(d); } }, () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [show]);

  const send = (change: () => Promise<PeriodOverview>): Promise<boolean> => {
    waiting.current++;
    const done = line.current.then(change).then(
      (next) => {
        if (--waiting.current === 0) show(next);
        return true;
      },
      async (err: unknown) => {
        waiting.current--;
        notify(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
        const saved = await api.get<PeriodAnswer>("/period").catch(() => null);
        if (saved?.settings && waiting.current === 0) show(saved);
        return false;
      }
    );
    line.current = done;
    return done;
  };

  if (!data) return failed ? <SectionError title={tr("Period")} /> : <PeriodCardSkeleton />;

  const { today } = data;
  const isToday = day === today;
  const inPeriod = periodOn(data.periods, day);
  const note = noteOn(data.days, day);
  const n = cycleDay(data, day);

  const saveNote = (change: Partial<PeriodDayNote>, period = !!inPeriod) => {
    const at = now.current!;
    const { date: _, ...next } = { ...noteOn(at.days, day), ...change };
    show({ ...at, days: [...at.days.filter((d) => d.date !== day), { date: day, ...next }] });
    void send(() => api.put<PeriodOverview>("/period/day", { date: day, period, ...next }));
  };
  const act = (what: "start" | "end" | "remove", on: string) => send(() => api.post<PeriodOverview>(`/period/${what}`, { date: on }));

  const start = (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => void act("start", today)}><Droplet className="h-4 w-4" aria-hidden /> {tr("My period started")}</Button>
      <Button variant="outline" onClick={() => setAsking("start")}>{tr("It started on another day")}</Button>
    </div>
  );
  const remove = inPeriod && (
    <ConfirmDialog
      destructive
      trigger={<button type="button" className={quiet}>{tr("Remove this period")}</button>}
      title={tr("Remove this period?")}
      description={tr("Takes {range} off your calendar. Symptoms and notes on those days stay.", { range: formatRange(inPeriod.start, inPeriod.lastDay) })}
      confirmLabel={tr("Remove")}
      onConfirm={() => void act("remove", inPeriod.start)}
    />
  );
  const doctor = isToday && data.doctor && !data.askEnd && <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm">{tr(DOCTOR_LINES[data.doctor])}</p>;

  return (
    <Card data-testid="period-card" className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <PeriodIcon />
          <h2 className="text-lg font-semibold">{tr("Period")}</h2>
        </div>
        <span className="text-right text-sm text-muted-foreground">
          {isToday && inPeriod ? tr("Since {date}", { date: formatShortDate(inPeriod.start) }) : isToday && n !== null && data.settings.predict ? tr("Day {n} of your cycle", { n }) : !isToday && (
            <button type="button" className={quiet} onClick={() => setDay(today)}>{tr("Go to today")}</button>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-4">
          {!isToday ? (
            <>
              <Headline small={n !== null ? tr("Day {n} of your cycle", { n }) : undefined} big={formatShortDate(day)} />
              <div className="flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5">
                <span className="text-[15px] font-medium">{tr("Period day")}</span>
                <Switch label={tr("Period day")} checked={!!inPeriod} onCheckedChange={(on) => saveNote(on ? {} : { flow: null }, on)} />
              </div>
              {inPeriod && <FlowPicker label={tr("Flow")} value={note.flow} onPick={(flow) => saveNote({ flow })} />}
            </>
          ) : data.askEnd ? (
            <>
              <Headline small={tr("Your period started {date}", { date: formatShortDate(data.askEnd) })} big={tr("When did it end?")}>
                <p className="mt-1 text-sm text-muted-foreground">{tr("Loop stopped counting after 10 days. If it’s still going on, choose today.")}</p>
              </Headline>
              <div><Button onClick={() => setAsking("end")}>{tr("Pick the last day")}</Button></div>
            </>
          ) : inPeriod ? (
            <>
              <Headline big={tr("Day {n}", { n: daysBetween(inPeriod.start, today) + 1 })}>
                <p className="mt-1 text-sm text-muted-foreground">{inPeriod.end ? tr("You marked today as the last day.") : trn(data.usualPeriod.days, "Yours usually last {n} day", "Yours usually last {n} days")}</p>
              </Headline>
              <FlowPicker label={tr("Flow today")} value={note.flow} onPick={(flow) => saveNote({ flow })} />
              <div>
                {inPeriod.end
                  ? <Button variant="outline" onClick={() => void act("start", today)}>{tr("It’s still going on")}</Button>
                  : <Button variant="outline" onClick={() => setAsking("end")}>{tr("My period ended")}</Button>}
              </div>
            </>
          ) : (
            <>
              <Waiting data={data} />
              {start}
            </>
          )}
          {doctor}
        </div>
        <PeriodCalendar key={date} data={data} weekStartsOn={user?.weekStartsOn ?? 1} selected={day} onSelect={setDay} />
      </div>

      <div className="flex flex-col gap-4 border-t pt-4">
        <SymptomChips label={isToday ? tr("Anything to note today?") : tr("Anything to note that day?")} value={note.symptoms} onChange={(symptoms) => saveNote({ symptoms })} />
        <NoteField key={`${day} ${note.note ?? ""}`} value={note.note ?? ""} onSave={(text) => saveNote({ note: text })} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <PrivateLine />
          {remove}
        </div>
      </div>

      <DateDialog
        open={asking !== null}
        onOpenChange={(o) => !o && setAsking(null)}
        title={asking === "end" ? tr("Which was the last day?") : tr("When did it start?")}
        description={asking === "end" ? tr("The last day with any bleeding.") : tr("The first day of bleeding, not spotting before it.")}
        today={today}
        min={asking === "end" ? (data.askEnd ?? inPeriod?.start ?? data.earliest) : data.earliest}
        onPick={(d) => act(asking!, d)}
      />
    </Card>
  );
}

export function PeriodCardSkeleton() {
  return (
    <Card className="flex flex-col gap-5" aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading…")}</span>
      <div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-5 w-20" /></div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex flex-col gap-3"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-56" /><Skeleton className="h-11 w-44 rounded-xl" /></div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </Card>
  );
}
