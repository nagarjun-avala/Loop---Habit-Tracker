"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

/** Six boxes that show one digit each. One real input sits on top, so typing, pasting and the phone's code suggestion all work. */
function CodeBoxes({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void }) {
  const [focused, setFocused] = React.useState(true);
  return (
    <div className="relative">
      <div className="grid grid-cols-6 gap-2 sm:gap-3" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className={cn(
              "flex aspect-square max-h-16 items-center justify-center rounded-xl border bg-background text-2xl font-semibold tabular-nums",
              focused && i === Math.min(value.length, 5) && "border-primary ring-2 ring-primary/30"
            )}
          >
            {value[i] ?? ""}
          </div>
        ))}
      </div>
      <input
        aria-label={tr("6-digit code")}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(v);
          if (v.length === 6) onComplete(v);
        }}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0"
      />
    </div>
  );
}

/** The second sign-in step, shown after a right password on an account with two-step verification. */
export function TwoStepForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { verifyTwoStep } = useAuth();
  const [mode, setMode] = React.useState<"app" | "backup">("app");
  const [code, setCode] = React.useState("");
  const [backup, setBackup] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const verify = async (input: { code: string } | { backupCode: string }) => {
    setBusy(true);
    setError(undefined);
    try {
      const { backupCodesLeft } = await verifyTwoStep(input);
      if (backupCodesLeft !== null) {
        notify(
          backupCodesLeft === 0
            ? tr("That was your last backup code. Get new ones in Settings.")
            : tr("Backup code used. {n} left. You can get new ones in Settings.", { n: backupCodesLeft })
        );
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
      setCode("");
      setBusy(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === "app") {
      if (code.length !== 6) return setError(tr("Enter the 6-digit code from your app."));
      void verify({ code });
    } else {
      if (backup.replace(/[\s-]/g, "").length !== 8) return setError(tr("Backup codes look like 7Q4K-9XRM."));
      void verify({ backupCode: backup });
    }
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">{mode === "app" ? tr("Enter your code") : tr("Use a backup code")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {mode === "app"
          ? tr("Open your authenticator app and type the 6-digit code for Loop.")
          : tr("Type one of the backup codes you saved when you turned on two-step verification. Each one works once.")}
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
        {mode === "app" ? (
          <CodeBoxes value={code} onChange={setCode} onComplete={(v) => !busy && void verify({ code: v })} />
        ) : (
          <Field label={tr("Backup code")} htmlFor="backup-code">
            <Input
              id="backup-code"
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={11}
              placeholder="7Q4K-9XRM"
              className="font-mono tracking-wider"
              value={backup}
              onChange={(e) => setBackup(e.target.value.toUpperCase())}
            />
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? tr("Checking…") : tr("Verify")}</Button>
      </form>
      <div className="mt-5 flex flex-col items-center gap-2 text-sm">
        <button
          type="button"
          className="font-semibold text-success underline-offset-4 hover:underline"
          onClick={() => {
            setMode(mode === "app" ? "backup" : "app");
            setError(undefined);
          }}
        >
          {mode === "app" ? tr("Use a backup code instead") : tr("Use a code from my app")}
        </button>
        <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={onCancel}>
          {tr("Back to log in")}
        </button>
      </div>
    </>
  );
}
