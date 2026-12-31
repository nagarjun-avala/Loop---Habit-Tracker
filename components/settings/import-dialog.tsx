"use client";

import { formatNumber, formatRegion } from "@/lib/format";
import * as React from "react";
import { FileUp, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api, ApiError } from "@/lib/api";
import type { ImportPreview, ImportSummary } from "@/lib/api-types";
import { useHabits } from "@/lib/habits-context";
import { cn } from "@/lib/utils";
import { save } from "./data-export";
import { msg, tr, trn } from "@/lib/i18n";

const SOURCE_LABEL: Record<ImportPreview["source"], string> = {
  "loop-json": msg("Loop backup"),
  "loop-csv": msg("Loop export"),
  "loop-habit-tracker": msg("Loop Habit Tracker (Android) export"),
  csv: msg("Spreadsheet"),
};

const TEMPLATE = "date,habit,status,amount,note\r\n2026-12-01,Read 20 pages,done,,\r\n2026-12-01,Drink water,,8,\r\n2026-12-02,Read 20 pages,skipped,,Travelling\r\n2026-12-02,Drink water,,6,\r\n";

const selectClass = "h-9 max-w-full rounded-xl border border-input bg-card px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const num = (n: number) => ({ n: formatNumber(n) });
const habitCount = (n: number) => trn(n, "{n} habit", "{n} habits", num(n));
const dayCount = (n: number) => trn(n, "{n} day", "{n} days", num(n));
const month = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(formatRegion(), { month: "short", year: "numeric", timeZone: "UTC" });
const range = (from: string | null, to: string | null) => (!from || !to ? tr("No days") : month(from) === month(to) ? month(from) : `${month(from)} – ${month(to)}`);

/** "3 tasks, 12 drinks": what a Loop backup holds besides habits. */
const extrasText = (e: NonNullable<ImportPreview["extras"]>) =>
  [
    e.tasks && trn(e.tasks, "{n} to-do", "{n} to-dos", num(e.tasks)),
    e.waterEntries && trn(e.waterEntries, "{n} drink", "{n} drinks", num(e.waterEntries)),
    e.sleepEntries && trn(e.sleepEntries, "{n} sleep", "{n} sleeps", num(e.sleepEntries)),
    e.moodEntries && trn(e.moodEntries, "{n} mood", "{n} moods", num(e.moodEntries)),
    e.periodDays && trn(e.periodDays, "{n} period entry", "{n} period entries", num(e.periodDays)),
    e.moneyEntries && trn(e.moneyEntries, "{n} money entry", "{n} money entries", num(e.moneyEntries)),
    e.goals && trn(e.goals, "{n} savings goal", "{n} savings goals", num(e.goals)),
    e.pauses && trn(e.pauses, "{n} break", "{n} breaks", num(e.pauses)),
  ].filter(Boolean).join(", ");

/** "new", "skip", or the id of an existing habit to merge into. */
type Choice = string;

/** Import from a file: pick it, check what Loop found and how each habit is matched, then add it. Nothing is ever deleted. */
export function ImportDialog() {
  const { refresh } = useHabits();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<ImportPreview | null>(null);
  const [choices, setChoices] = React.useState<Record<number, Choice>>({});
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState<"reading" | "importing" | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setChoices({});
    setSummary(null);
    setError(undefined);
    if (input.current) input.current.value = "";
  };

  const onOpenChange = (next: boolean) => {
    if (busy === "importing") return;
    setOpen(next);
    if (!next && summary) void refresh(); // the new habits show up everywhere once the dialog is gone
    if (next) reset();
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError(undefined);
    setSummary(null);
    if (f.size > 10 * 1024 * 1024) {
      setFile(null);
      setPreview(null);
      return setError(tr("That file is larger than 10 MB."));
    }
    setFile(f);
    setBusy("reading");
    try {
      const p = await api.upload<ImportPreview>("/me/import/preview", f);
      setPreview(p);
      setChoices(Object.fromEntries(p.habits.map((h) => [h.key, h.match ? h.match.id : "new"])));
    } catch (e) {
      setPreview(null);
      setError(e instanceof ApiError ? e.message : tr("Couldn’t read that file. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const included = preview ? preview.habits.filter((h) => choices[h.key] !== "skip") : [];
  const days = included.reduce((n, h) => n + h.checkIns + h.slips, 0);
  const extras = preview?.extras;
  const dropped = preview ? preview.dropped.future + preview.dropped.tooOld + preview.dropped.unreadable : 0;

  const run = async () => {
    if (!file || !preview) return;
    setBusy("importing");
    setError(undefined);
    const header = preview.habits.map((h) => `${h.key}=${choices[h.key] === "new" || choices[h.key] === "skip" ? choices[h.key] : `merge:${choices[h.key]}`}`).join(";");
    try {
      setSummary(await api.upload<ImportSummary>("/me/import", file, header ? { "X-Import-Choices": header } : {}));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tr("Couldn’t import that file. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Upload className="h-4 w-4" aria-hidden /> {tr("Import")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{summary ? tr("Import finished") : tr("Import habits")}</DialogTitle>
          <DialogDescription>{summary ? tr("Everything below is now in Loop.") : tr("Nothing in your account is deleted. Days you already have stay as they are.")}</DialogDescription>
        </DialogHeader>

        {summary ? (
          <SummaryView summary={summary} />
        ) : (
          <>
            <input ref={input} type="file" accept=".json,.zip,.csv,application/json,application/zip,text/csv" className="sr-only" id="import-file" aria-label={tr("Choose a file to import")} onChange={(e) => void pick(e.target.files?.[0])} />
            <div className={cn("flex items-center gap-3 rounded-2xl border-2 border-dashed border-input px-4 py-3", busy === "reading" && "opacity-60")}>
              <FileUp className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                {file ? (
                  <>
                    <p className="truncate font-semibold">{file.name}</p>
                    <p className="text-muted-foreground">
                      {busy === "reading" ? tr("Reading…") : preview ? `${tr(SOURCE_LABEL[preview.source])} · ${habitCount(preview.habits.length)}` : tr("Couldn’t read this file")}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">{tr("Choose a file")}</p>
                    <p className="text-muted-foreground">{tr("A Loop backup (JSON or ZIP), a Loop Habit Tracker (Android) export, or a CSV.")}</p>
                  </>
                )}
              </div>
              <Button type="button" variant="outline" className="shrink-0" disabled={busy !== null} onClick={() => input.current?.click()}>
                {file ? tr("Choose another") : tr("Choose file")}
              </Button>
            </div>
            {!preview && (
              <p className="mt-3 text-sm text-muted-foreground">
                {tr("From another app? Make a CSV with one row per day: date, habit, and optionally status, amount and note.")}{" "}
                <button type="button" className="font-semibold text-success hover:underline" onClick={() => save(new Blob(["\uFEFF" + TEMPLATE], { type: "text/csv" }), "loop-import-template.csv")}>
                  {tr("Download the template")}
                </button>
              </p>
            )}

            {preview && preview.habits.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-[0.06em] text-muted-foreground">
                      <th className="w-8 py-2 font-medium"><span className="sr-only">{tr("Import")}</span></th>
                      <th className="py-2 pr-3 font-medium">{tr("Habit found")}</th>
                      <th className="py-2 font-medium">{tr("What to do")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.habits.map((h) => {
                      const choice = choices[h.key] ?? "new";
                      const same = preview.existing.filter((e) => e.kind === h.kind);
                      const count = h.kind === "break" ? trn(h.slips, "{n} slip", "{n} slips", num(h.slips)) : trn(h.checkIns, "{n} check-in", "{n} check-ins", num(h.checkIns));
                      return (
                        <tr key={h.key} className="border-b last:border-0">
                          <td className="py-2.5 align-top">
                            <input
                              type="checkbox"
                              className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                              aria-label={tr("Import {name}", { name: h.name })}
                              checked={choice !== "skip"}
                              onChange={(e) => setChoices((c) => ({ ...c, [h.key]: e.target.checked ? (h.match?.id ?? "new") : "skip" }))}
                            />
                          </td>
                          <td className="py-2.5 pr-3 align-top">
                            <p className="font-semibold">
                              {h.name}
                              {h.kind === "break" && <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{tr("To break")}</span>}
                            </p>
                            <p className="text-muted-foreground">
                              {count} · {range(h.from, h.to)}
                            </p>
                          </td>
                          <td className="py-2.5 align-top">
                            <select
                              aria-label={tr("What to do with {name}", { name: h.name })}
                              className={selectClass}
                              disabled={choice === "skip"}
                              value={choice === "skip" ? (h.match?.id ?? "new") : choice}
                              onChange={(e) => setChoices((c) => ({ ...c, [h.key]: e.target.value }))}
                            >
                              <option value="new">{tr("Add as a new habit")}</option>
                              {same.map((e) => (
                                <option key={e.id} value={e.id}>
                                  {tr("Merge into “{name}”", { name: e.name })}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {preview && (
              <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
                {included.length === 0 && !extras?.tasks && !extras?.waterEntries && !extras?.sleepEntries && !extras?.moodEntries && !extras?.periodDays && !extras?.moneyEntries && !extras?.goals
                  ? tr("Nothing to import. Tick at least one habit.")
                  : tr("{habits} with {days} will be imported.", { habits: habitCount(included.length), days: dayCount(days) })}
                {extras && extras.tasks + extras.waterEntries + extras.sleepEntries + (extras.moodEntries ?? 0) + (extras.periodDays ?? 0) + (extras.moneyEntries ?? 0) + (extras.goals ?? 0) + extras.pauses > 0 &&
<> {tr("Also {list}.", { list: extrasText(extras) })}</>}
                {dropped > 0 && <> {trn(dropped, "{n} row left out (future days, days before 2000 or unreadable dates).", "{n} rows left out (future days, days before 2000 or unreadable dates).", num(dropped))}</>}
              </p>
            )}
          </>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

        <DialogFooter>
          {summary ? (
            <DialogClose asChild>
              <Button>{tr("Done")}</Button>
            </DialogClose>
          ) : (
            <>
              <DialogClose asChild>
                <Button variant="outline" disabled={busy === "importing"}>{tr("Cancel")}</Button>
              </DialogClose>
              <Button disabled={!preview || busy !== null || (included.length === 0 && !(extras && extras.tasks + extras.waterEntries + extras.sleepEntries + (extras.moodEntries ?? 0) + (extras.periodDays ?? 0) + (extras.moneyEntries ?? 0) + (extras.goals ?? 0) + extras.pauses))} onClick={() => void run()}>
                {busy === "importing" ? tr("Importing…") : included.length ? trn(included.length, "Import {n} habit", "Import {n} habits", num(included.length)) : tr("Import")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryView({ summary: s }: { summary: ImportSummary }) {
  const rows: [string, number][] = [
    [tr("New habits"), s.habitsAdded],
    [tr("Habits merged"), s.habitsMerged],
    [tr("Check-ins"), s.checkIns],
    [tr("Counts"), s.amounts],
    [tr("Skipped days"), s.skips],
    [tr("Slips"), s.slips],
    [tr("Notes"), s.notes],
    [tr("To-dos"), s.tasks],
    [tr("Drinks"), s.waterEntries],
    [tr("Sleeps"), s.sleepEntries],
    [tr("Moods"), s.moodEntries ?? 0],
    [tr("Period entries"), s.periodDays ?? 0],
    [tr("Money entries"), s.moneyEntries ?? 0],
    [tr("Savings goals"), s.goals ?? 0],
    [tr("Breaks"), s.pauses],
  ];
  const shown = rows.filter(([, n]) => n > 0);
  return (
    <div>
      {shown.length ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl bg-muted px-4 py-3 text-sm sm:grid-cols-3">
          {shown.map(([label, n]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-display text-xl font-semibold">{formatNumber(n)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm">{tr("Nothing new: everything in the file was already in Loop.")}</p>
      )}
      {s.alreadyThere > 0 && <p className="mt-3 text-sm text-muted-foreground">{trn(s.alreadyThere, "{n} day you already had stayed as they were.", "{n} days you already had stayed as they were.", num(s.alreadyThere))}</p>}
    </div>
  );
}
