"use client";

import * as React from "react";
import { Droplet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { BMI_BAND_LABEL, litres, type WaterOverview } from "@/lib/water";
import { BodyFields, bodyFormFrom, bodyPayload, type BodyForm } from "./body-fields";

interface WaterSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overview: WaterOverview | undefined;
  /** The current year, in the user's time zone. */
  year: number;
  onSaved: (o: WaterOverview) => void;
}

/** First step: body details. Second: the suggested daily target, to take or replace with your own. */
export function WaterSetupDialog({ open, onOpenChange, overview, year, onSaved }: WaterSetupDialogProps) {
  const [form, setForm] = React.useState<BodyForm>(() => bodyFormFrom(overview?.settings ?? null));
  const [step, setStep] = React.useState<"body" | "target">("body");
  const [result, setResult] = React.useState<WaterOverview>();
  const [own, setOwn] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  // start afresh each time it opens (not when the saved settings come back, which would jump back to the first step)
  const settingsRef = React.useRef(overview?.settings ?? null);
  settingsRef.current = overview?.settings ?? null;
  React.useEffect(() => {
    if (!open) return;
    setForm(bodyFormFrom(settingsRef.current));
    setStep("body");
    setOwn(null);
    setError(undefined);
  }, [open]);

  const save = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      const o = await api.put<WaterOverview>("/water/settings", body);
      setResult(o);
      onSaved(o);
      return o;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const next = async (e: React.FormEvent) => {
    e.preventDefault();
    const { body, error: problem } = bodyPayload(form, year);
    if (!body) return setError(problem);
    // a fresh setup follows the suggestion; someone changing details keeps their own target if they had one
    if (await save({ ...body, enabled: true })) setStep("target");
  };

  const saveOwn = async (e: React.FormEvent) => {
    e.preventDefault();
    const l = Number(own);
    if (!own || Number.isNaN(l) || l < 0.5 || l > 10) return setError("Enter a target between 0.5 and 10 litres.");
    if (await save({ customTargetMl: Math.round(l * 1000) })) onOpenChange(false);
  };

  const takeSuggested = async () => {
    if (result?.settings?.customTargetMl != null && !(await save({ customTargetMl: null }))) return;
    onOpenChange(false);
  };

  const s = result?.suggestion;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {step === "body" ? (
          <form onSubmit={next} noValidate>
            <DialogHeader>
              <DialogTitle>Track your water</DialogTitle>
              <DialogDescription>We’ll suggest a daily target from your body. These details are only used for that, and you can change them any time.</DialogDescription>
            </DialogHeader>
            <BodyFields form={form} onChange={setForm} idPrefix="setup" />
            {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>See my target</Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={saveOwn} noValidate>
            <DialogHeader>
              <DialogTitle>Your daily target</DialogTitle>
              <DialogDescription>Log every drink through the day. The ring fills as you go.</DialogDescription>
            </DialogHeader>
            {s ? (
              <div className="rounded-2xl border border-accent-border bg-accent p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300"><Droplet className="h-5 w-5" aria-hidden /></span>
                  <div>
                    <p className="text-sm text-muted-foreground">Suggested daily target</p>
                    <p className="font-display text-3xl font-bold">{litres(s.baseMl)}</p>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-muted-foreground">BMI</dt><dd className="font-semibold">{s.bmi !== null && s.band ? `${s.bmi} · ${BMI_BAND_LABEL[s.band]}` : "No height given"}</dd></div>
                  <div><dt className="text-muted-foreground">Age</dt><dd className="font-semibold">{s.age}</dd></div>
                  <div><dt className="text-muted-foreground">Rate</dt><dd className="font-semibold">{s.mlPerKg} ml per kg</dd></div>
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  {s.weightUsedKg !== result?.settings?.weightKg && `Worked out from ${s.weightUsedKg} kg, since water needs don’t rise with every extra kilo. `}
                  Exercise and hot weather add to it on the day. A general guide, not medical advice: if you have kidney or heart problems, or are pregnant, ask your doctor.
                </p>
              </div>
            ) : (
              <p className="rounded-2xl border bg-muted p-4 text-sm">We don’t suggest a target for under-18s. Set your own below, or ask a doctor what suits you.</p>
            )}
            {(own !== null || !s) && (
              <Field label="My own daily target (litres)" htmlFor="own-target" className="mt-4">
                <Input id="own-target" inputMode="decimal" autoFocus placeholder="e.g. 2.5" value={own ?? ""} onChange={(e) => setOwn(e.target.value)} />
              </Field>
            )}
            {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              {own !== null || !s ? (
                <>
                  {s && <Button type="button" variant="outline" onClick={() => setOwn(null)}>Back</Button>}
                  <Button type="submit" disabled={busy}>Save my target</Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => setOwn("")}>Set my own</Button>
                  <Button type="button" disabled={busy} onClick={() => void takeSuggested()}>Use {litres(s.baseMl)}</Button>
                </>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
