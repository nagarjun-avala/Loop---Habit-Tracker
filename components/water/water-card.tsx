"use client";

import { formatInstantTime } from "@/lib/format";
import * as React from "react";
import { ChevronDown, Droplet, Plus, Settings2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SectionError } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { formatVolume, INTENSITY_OPTIONS, litres, targetParts, type Intensity, type VolumeUnit, type WaterDay, type WaterOverview } from "@/lib/water";
import { Choice } from "./body-fields";
import { WaterOff } from "./water-off";
import { WaterRing } from "./water-ring";
import { WaterSetupDialog } from "./water-setup-dialog";
import { msg, tr, trn } from "@/lib/i18n";

const QUICK_ADD = [250, 500, 1000];
const QUICK =
  "flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border bg-secondary text-sm font-semibold [&:lang(te)]:text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const timeOf = (iso: string) => formatInstantTime(iso);

interface WaterCardProps {
  /** The day being looked at on the Today page. */
  date: string;
  today: string;
}

/** Water on the Today page: the day's ring, quick-add buttons, any amount in ml or L, the day's log, and its exercise. */
export function WaterCard({ date, today }: WaterCardProps) {
  const [overview, setOverview] = React.useState<WaterOverview>();
  const [day, setDay] = React.useState<WaterDay>();
  const [setupOpen, setSetupOpen] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const loadOverview = React.useCallback(() => {
    api.get<WaterOverview>("/water").then(
      (o) => {
        setOverview(o);
        setFailed(false);
      },
      () => setFailed(true)
    );
  }, []);
  React.useEffect(loadOverview, [loadOverview]);

  // the day: today comes with the overview; another day is fetched on its own
  React.useEffect(() => {
    if (!overview?.settings) return;
    if (date === today && overview.today?.date === date) return setDay(overview.today);
    let cancelled = false;
    setDay(undefined);
    api.get<WaterDay>(`/water/days/${date}`).then((d) => !cancelled && setDay(d), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [date, today, overview]);

  const year = Number(today.slice(0, 4)) || new Date().getFullYear();
  const setup = <WaterSetupDialog open={setupOpen} onOpenChange={setSetupOpen} overview={overview} year={year} onSaved={setOverview} />;

  let content: React.ReactNode;
  if (failed && !overview) content = <SectionError title={tr("Water")} />;
  else if (!overview) content = <WaterCardSkeleton />;
  else if (!overview.settings) {
    content = (
      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <WaterIcon />
          <h2 className="text-lg font-semibold">{tr("Water")}</h2>
        </div>
        <p className="text-sm text-muted-foreground">{tr("Log every glass and get a daily target worked out from your height, weight, age and sex.")}</p>
        <Button onClick={() => setSetupOpen(true)}>{tr("Track your water")}</Button>
      </Card>
    );
  } else if (!overview.settings.enabled) content = <WaterOff />;
  else {
    content = (
      <WaterDayCard key={date} day={day} overview={overview} onSetup={() => setSetupOpen(true)} onChanged={(d) => {
        setDay(d);
        if (d.isToday) setOverview((o) => (o ? { ...o, today: d } : o));
      }} />
    );
  }

  // the dialog stays in one place in the tree, so it keeps its step when the card behind it changes
  return (
    <>
      {content}
      {setup}
    </>
  );
}

function WaterIcon() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300">
      <Droplet className="h-4 w-4" aria-hidden />
    </span>
  );
}

export function WaterCardSkeleton() {
  return (
    <Card className="flex flex-col gap-4" aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading water…")}</span>
      <div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-5 w-20" /></div>
      <div className="flex items-center gap-4"><Skeleton className="h-[120px] w-[120px] rounded-full" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div></div>
      <div className="flex gap-2"><Skeleton className="h-10 flex-1 rounded-xl" /><Skeleton className="h-10 flex-1 rounded-xl" /><Skeleton className="h-10 flex-1 rounded-xl" /></div>
    </Card>
  );
}

interface WaterDayCardProps {
  day: WaterDay | undefined;
  overview: WaterOverview;
  onChanged: (d: WaterDay) => void;
  onSetup: () => void;
}

function WaterDayCard({ day, overview, onChanged, onSetup }: WaterDayCardProps) {
  const settings = overview.settings!;
  const [amount, setAmount] = React.useState("");
  const [unit, setUnit] = React.useState<VolumeUnit>(settings.unit);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();

  if (!day) return <WaterCardSkeleton />;

  const run = async (call: () => Promise<WaterDay>) => {
    setBusy(true);
    setError(undefined);
    try {
      onChanged(await call());
    } catch (e) {
      notify(e instanceof Error ? e.message : tr("Couldn’t save that. Try again."));
    } finally {
      setBusy(false);
    }
  };
  const log = (value: number, u: VolumeUnit) => run(() => api.post<WaterDay>("/water/entries", { amount: value, unit: u, ...(day.isToday ? {} : { date: day.date }) }));
  const remove = (id: string) => run(() => api.del<WaterDay>(`/water/entries/${id}`));

  const logTyped = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(amount.replace(",", "."));
    if (!amount.trim() || Number.isNaN(v) || v <= 0) return setError(tr("Enter how much you drank."));
    const ml = unit === "l" ? v * 1000 : v;
    if (ml < 10 || ml > 5000) return setError(tr("Log between 10 ml and 5 L at a time."));
    void log(v, unit).then(() => setAmount(""));
  };

  const target = day.targetMl;
  const left = target ? Math.max(0, target - day.totalMl) : null;
  const pct = target ? Math.round((day.totalMl / target) * 100) : null;
  const glass = settings.glassSizeMl ?? 250;
  const headline = target === null ? tr("No target yet") : left === 0 ? (day.isToday ? tr("Goal reached. Nice work.") : tr("Goal reached that day.")) : day.isToday ? tr("{pct}% of today’s goal", { pct: pct ?? 0 }) : tr("{pct}% of that day’s goal", { pct: pct ?? 0 });
  const sub =
    target === null
      ? tr("Add your details to get a daily target.")
      : day.totalMl > 5000
      ? tr("That’s a lot of water. Spread it out, and stop if you feel unwell.")
      : left === 0
      ? tr("{amount} in. Anything more is a bonus.", { amount: formatVolume(day.totalMl, settings.unit) })
      : trn(Math.ceil(left! / glass), "{left} to go. About {n} more glass.", "{left} to go. About {n} more glasses.", { left: litres(left!) });
  const parts = day.breakdown && targetParts(day.breakdown, day.exerciseMinutes);
  const showAdvanced = overview.pro && settings.advanced;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <WaterIcon />
          <h2 className="text-lg font-semibold">{tr("Water")}</h2>
        </div>
        <button type="button" onClick={onSetup} aria-label={tr("Water details")} className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Settings2 className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="flex items-center gap-4">
        <WaterRing totalMl={day.totalMl} targetMl={target} />
        <div className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
          <p className="font-semibold text-foreground">{headline}</p>
          <p className="mt-1">{sub}</p>
        </div>
      </div>

      {parts && parts.length > 1 && (
        <p className="text-xs text-muted-foreground">{tr("Target: {parts}", { parts: parts.join(" · ") })}</p>
      )}
      {day.breakdown?.mode === "advanced" && day.isToday && (
        <p className="text-xs text-muted-foreground">{tr("Aim for about {ml} ml an hour while you’re awake.", { ml: day.breakdown.mlPerWakingHour })}</p>
      )}

      <div className="flex gap-2">
        {QUICK_ADD.map((ml) => (
          <button key={ml} type="button" className={QUICK} disabled={busy} onClick={() => void log(ml, "ml")} aria-label={ml >= 1000 ? tr("Log {n} litre", { n: ml / 1000 }) : tr("Log {ml} ml", { ml })}>
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {ml >= 1000 ? tr("{litres} L", { litres: ml / 1000 }) : tr("{ml} ml", { ml })}
          </button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={logTyped} noValidate>
        <label htmlFor="water-amount" className="sr-only">{tr("Other amount")}</label>
        <Input id="water-amount" inputMode="decimal" className="h-10 w-0 min-w-0 flex-1" placeholder={tr("Amount##water")} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <div className="w-24 shrink-0">
          <Choice label={tr("Unit")} value={unit} options={[{ value: "ml", label: msg("ml") }, { value: "l", label: msg("L") }]} onChange={setUnit} />
        </div>
        <Button type="submit" className="min-h-10 px-4 text-sm" disabled={busy}>{tr("Log")}</Button>
      </form>
      {error && <p role="alert" className="-mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <ExerciseRow key={`${day.date}-${day.exerciseMinutes}`} day={day} disabled={busy} onSave={(changes) => run(() => api.patch<WaterDay>(`/water/days/${day.date}`, changes))} />
      {showAdvanced && <DayDetails day={day} disabled={busy} onSave={(changes) => run(() => api.patch<WaterDay>(`/water/days/${day.date}`, changes))} />}

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {day.isToday ? tr("Today’s log") : tr("That day’s log")}
          {day.entries.length > 0 && <> · {trn(day.entries.length, "{n} drink", "{n} drinks")}</>}
        </p>
        {day.entries.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{tr("Nothing logged yet.")}</p>
        ) : (
          <ul className="divide-y" aria-label={tr("Drinks logged")}>
            {day.entries.map((e) => (
              <li key={e.id} className="flex items-center py-2 text-sm">
                <span className="tabular-nums text-muted-foreground">{timeOf(e.loggedAt)}</span>
                <span className="ml-auto mr-3 font-semibold tabular-nums">{formatVolume(e.amountMl, settings.unit)}</span>
                <button
                  type="button"
                  aria-label={tr("Remove {amount} logged at {time}", { amount: formatVolume(e.amountMl, settings.unit), time: timeOf(e.loggedAt) })}
                  disabled={busy}
                  onClick={() => void remove(e.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function ExerciseRow({ day, disabled, onSave }: { day: WaterDay; disabled: boolean; onSave: (c: Record<string, unknown>) => void }) {
  const [minutes, setMinutes] = React.useState(day.exerciseMinutes ? String(day.exerciseMinutes) : "");
  const save = () => {
    const n = minutes.trim() === "" ? 0 : Number(minutes);
    if (!Number.isInteger(n) || n < 0 || n > 600 || n === day.exerciseMinutes) return;
    onSave({ exerciseMinutes: n });
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border px-3 py-2">
      <label htmlFor="water-exercise" className="flex-1 text-sm">{day.isToday ? tr("Exercise today") : tr("Exercise that day")}</label>
      <Input
        id="water-exercise"
        inputMode="numeric"
        className="h-9 w-20 text-right"
        placeholder="0"
        value={minutes}
        disabled={disabled}
        onChange={(e) => setMinutes(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
      />
      <span className="text-sm text-muted-foreground">{tr("min")}</span>
    </div>
  );
}

/** The fuller calculator's details for one day: how hard the exercise was, coffee and alcohol, a fever, extra loss. */
function DayDetails({ day, disabled, onSave }: { day: WaterDay; disabled: boolean; onSave: (c: Record<string, unknown>) => void }) {
  const [open, setOpen] = React.useState(false);
  const num = (v: number | null) => (v === null ? "" : String(v));
  const [form, setForm] = React.useState({ coffee: num(day.caffeinatedDrinks), alcohol: num(day.alcoholicDrinks), temp: num(day.bodyTempC), loss: num(day.extraLossMl) });
  const field = (key: keyof typeof form, apiKey: string, parse: (v: string) => number) => ({
    value: form[key],
    disabled,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value })),
    onBlur: () => {
      const v = form[key].trim() === "" ? null : parse(form[key]);
      if (v !== null && Number.isNaN(v)) return;
      onSave({ [apiKey]: v });
    },
  });

  return (
    <div className="rounded-xl border">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium">
        {day.isToday ? tr("More about today") : tr("More about that day")}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t px-3 py-3 text-sm">
          <div className="flex flex-col gap-1.5">
            <span className="font-semibold">{tr("How hard was the exercise?")}</span>
            <Choice<Intensity> label={tr("Exercise intensity")} value={day.exerciseIntensity ?? "Moderate"} options={INTENSITY_OPTIONS} onChange={(v) => onSave({ exerciseIntensity: v })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="font-semibold">{tr("Coffees or teas")}</span><Input inputMode="numeric" className="h-9" placeholder="0" {...field("coffee", "caffeinatedDrinks", (v) => parseInt(v, 10))} /></label>
            <label className="flex flex-col gap-1.5"><span className="font-semibold">{tr("Alcoholic drinks")}</span><Input inputMode="numeric" className="h-9" placeholder="0" {...field("alcohol", "alcoholicDrinks", (v) => parseInt(v, 10))} /></label>
            <label className="flex flex-col gap-1.5"><span className="font-semibold">{tr("Body temp (°C)")}</span><Input inputMode="decimal" className="h-9" placeholder={tr("If unwell")} {...field("temp", "bodyTempC", Number)} /></label>
            <label className="flex flex-col gap-1.5"><span className="font-semibold">{tr("Extra loss (ml)")}</span><Input inputMode="numeric" className="h-9" placeholder={tr("Vomiting, diarrhoea")} {...field("loss", "extraLossMl", (v) => parseInt(v, 10))} /></label>
          </div>
        </div>
      )}
    </div>
  );
}
