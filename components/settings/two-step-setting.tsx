"use client";

import * as React from "react";
import QRCode from "qrcode";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatInstantDay } from "@/lib/format";
import type { TwoStepStatus } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { notify } from "@/lib/notify";
import { ChangePasswordDialog } from "./change-password-dialog";
import { tr } from "@/lib/i18n";

const errorText = (e: unknown) => (e instanceof Error ? e.message : tr("Something went wrong. Try again."));
/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP", easier to type into an app by hand. */
const groupKey = (key: string) => key.replace(/(.{4})/g, "$1 ").trim();

function downloadCodes(codes: string[]) {
  const text = [tr("Loop backup codes"), tr("Each code signs you in once if you can't use your authenticator app."), codes.join("\n")].join("\n\n") + "\n";
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "loop-backup-codes.txt";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Row({ icon, title, badge, detail, action }: { icon: React.ReactNode; title: string; badge?: React.ReactNode; detail: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground" aria-hidden>{icon}</span>
      <div className="min-w-[10rem] flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">{title}{badge}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      {action}
    </div>
  );
}

/** "Sign-in and security": two-step verification and the password. */
export function SignInSecurity() {
  const { refreshUser } = useAuth();
  const [status, setStatus] = React.useState<TwoStepStatus>();
  const [setupOpen, setSetupOpen] = React.useState(false);
  const [manageOpen, setManageOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setStatus(await api.get<TwoStepStatus>("/me/two-step"));
    } catch {
      /* the row says "Checking…" until it loads */
    }
  }, []);
  React.useEffect(() => void load(), [load]);

  const changed = () => {
    void load();
    void refreshUser();
  };

  const on = status?.enabled;
  return (
    <div className="divide-y">
      <Row
        icon={<ShieldCheck className="h-5 w-5" />}
        title={tr("Two-step verification")}
        badge={
          status && (
            <span className={on ? "rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground" : "rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"}>
              {on ? tr("On##status") : tr("Off")}
            </span>
          )
        }
        detail={
          !status
            ? tr("Checking…")
            : on
              ? tr("Authenticator app · {backupCodesLeft} of 10 backup codes left", { backupCodesLeft: status.backupCodesLeft })
              : tr("Ask for a code from an authenticator app when you sign in with your password.")
        }
        action={
          status && (
            <Button variant="outline" className="min-h-9 px-4 text-sm" onClick={() => (on ? setManageOpen(true) : setSetupOpen(true))}>
              {on ? tr("Manage") : tr("Turn on")}
            </Button>
          )
        }
      />
      <Row
        icon={<KeyRound className="h-5 w-5" />}
        title={tr("Password")}
        detail={tr("Changing it signs out your other devices.")}
        action={<ChangePasswordDialog trigger={<Button variant="outline" className="min-h-9 px-4 text-sm">{tr("Change")}</Button>} />}
      />
      <SetupDialog open={setupOpen} onOpenChange={setSetupOpen} onDone={changed} />
      {status && <ManageDialog open={manageOpen} onOpenChange={setManageOpen} status={status} onChanged={changed} />}
    </div>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div>
      <ul aria-label={tr("Backup codes")} className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl bg-muted px-5 py-4 font-mono text-[15px] tracking-wide">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="mt-3 flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-9 px-4 text-sm"
          onClick={() => void navigator.clipboard?.writeText(codes.join("\n")).then(() => setCopied(true), () => undefined)}
        >
          {copied ? tr("Copied") : tr("Copy")}
        </Button>
        <Button type="button" variant="outline" className="min-h-9 px-4 text-sm" onClick={() => downloadCodes(codes)}>{tr("Download")}</Button>
      </div>
    </div>
  );
}

type SetupStep = { at: "password" } | { at: "scan"; secret: string; url: string; qr: string } | { at: "codes"; codes: string[] };

/** Password, then scan and enter a code (step 1 of 2), then save the backup codes (step 2 of 2). */
function SetupDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const { user } = useAuth();
  const [step, setStep] = React.useState<SetupStep>({ at: "password" });
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setStep({ at: "password" });
      setPassword("");
      setCode("");
      setError(undefined);
    }
  }, [open]);

  const close = (o: boolean) => {
    // once it's on, closing (any way) still counts as done
    if (!o && step.at === "codes") onDone();
    onOpenChange(o);
  };

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError(tr("Enter your password."));
    setBusy(true);
    setError(undefined);
    try {
      const r = await api.post<{ secret: string; otpauthUrl: string }>("/me/two-step/setup", { password });
      const qr = await QRCode.toDataURL(r.otpauthUrl, { margin: 1, width: 360, color: { dark: "#1B1F1D", light: "#FFFFFF" } });
      setStep({ at: "scan", secret: r.secret, url: r.otpauthUrl, qr });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(clean)) return setError(tr("Enter the 6-digit code from the app."));
    setBusy(true);
    setError(undefined);
    try {
      const r = await api.post<{ backupCodes: string[] }>("/me/two-step/enable", { code: clean });
      setStep({ at: "codes", codes: r.backupCodes });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg">
        {step.at === "password" && (
          <form onSubmit={start} noValidate>
            <DialogHeader>
              <DialogTitle>{tr("Turn on two-step verification")}</DialogTitle>
              <DialogDescription>
                {tr("Signing in with your password will also need a 6-digit code from an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator, Authy or 1Password. Enter your password to start.")}
              </DialogDescription>
            </DialogHeader>
            <Field label={tr("Password")} htmlFor="two-step-password">
              <Input id="two-step-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={busy}>{busy ? tr("One moment…") : tr("Continue")}</Button>
            </DialogFooter>
          </form>
        )}

        {step.at === "scan" && (
          <form onSubmit={confirm} noValidate>
            <DialogHeader>
              <DialogTitle>{tr("Turn on two-step verification")}</DialogTitle>
              <DialogDescription>{tr("Step 1 of 2 · Scan this with your authenticator app, then type the code it shows.")}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap items-center gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser */}
              <img src={step.qr} alt={tr("QR code to scan with your authenticator app")} width={168} height={168} className="rounded-2xl border bg-white p-2" />
              <div className="min-w-[12rem] flex-1">
                <p className="text-sm font-semibold">{tr("Can’t scan? Type this key:")}</p>
                <p data-testid="two-step-key" className="mt-2 inline-block select-all rounded-xl bg-muted px-3 py-2 font-mono text-sm tracking-wider">{groupKey(step.secret)}</p>
                {user && <p className="mt-2 break-all text-sm text-muted-foreground">{tr("Account: {email}", { email: user.email })}</p>}
                <a href={step.url} className="mt-1 inline-block text-sm font-semibold text-success underline-offset-4 hover:underline sm:hidden">{tr("Open in an app on this phone")}</a>
              </div>
            </div>
            <Field label={tr("Code from the app")} htmlFor="two-step-code" className="mt-5">
              <Input
                id="two-step-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={7}
                placeholder="123 456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
              />
            </Field>
            {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={busy}>{busy ? tr("Checking…") : tr("Next")}</Button>
            </DialogFooter>
          </form>
        )}

        {step.at === "codes" && (
          <div>
            <DialogHeader>
              <DialogTitle>{tr("Save your backup codes")}</DialogTitle>
              <DialogDescription>
                {tr("Step 2 of 2 · Two-step verification is on. If you lose your phone, each code signs you in once. They are shown only now. Your other devices were signed out.")}
              </DialogDescription>
            </DialogHeader>
            <BackupCodes codes={step.codes} />
            <DialogFooter>
              <Button
                type="button"
                onClick={() => {
                  close(false);
                  notify(tr("Two-step verification is on."));
                }}
              >
                {tr("I’ve saved them")}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

type ManageStep = { at: "menu" } | { at: "password"; action: "codes" | "off" } | { at: "codes"; codes: string[] };

/** With two-step on: get new backup codes, or turn it off. Both ask for the password. */
function ManageDialog({ open, onOpenChange, status, onChanged }: { open: boolean; onOpenChange: (o: boolean) => void; status: TwoStepStatus; onChanged: () => void }) {
  const [step, setStep] = React.useState<ManageStep>({ at: "menu" });
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setStep({ at: "menu" });
      setPassword("");
      setError(undefined);
    }
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step.at !== "password") return;
    if (!password) return setError(tr("Enter your password."));
    setBusy(true);
    setError(undefined);
    try {
      if (step.action === "off") {
        await api.post("/me/two-step/disable", { password });
        onOpenChange(false);
        onChanged();
        notify(tr("Two-step verification is off. Your other devices were signed out."));
      } else {
        const r = await api.post<{ backupCodes: string[] }>("/me/two-step/backup-codes", { password });
        setStep({ at: "codes", codes: r.backupCodes });
        onChanged();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const since = status.enabledAt ? formatInstantDay(status.enabledAt) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {step.at === "menu" && (
          <div>
            <DialogHeader>
              <DialogTitle>{tr("Two-step verification")}</DialogTitle>
              <DialogDescription>
                {since ? tr("On since {date}. You have {n} of 10 backup codes left.", { date: since, n: status.backupCodesLeft }) : tr("On. You have {n} of 10 backup codes left.", { n: status.backupCodesLeft })}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <Button variant="outline" className="justify-start" onClick={() => setStep({ at: "password", action: "codes" })}>
                <LockKeyhole className="h-4 w-4" aria-hidden /> {tr("Get new backup codes")}
              </Button>
              <Button
                variant="outline"
                className="justify-start border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                onClick={() => setStep({ at: "password", action: "off" })}
              >
                {tr("Turn off two-step verification")}
              </Button>
            </div>
          </div>
        )}

        {step.at === "password" && (
          <form onSubmit={submit} noValidate>
            <DialogHeader>
              <DialogTitle>{step.action === "off" ? tr("Turn off two-step verification?") : tr("Get new backup codes")}</DialogTitle>
              <DialogDescription>
                {step.action === "off"
                  ? tr("Signing in will need only your password. Your other devices will be signed out and we’ll email you.")
                  : tr("Your old backup codes will stop working.")}
              </DialogDescription>
            </DialogHeader>
            <Field label={tr("Password")} htmlFor="manage-two-step-password">
              <Input id="manage-two-step-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep({ at: "menu" })}>{tr("Back")}</Button>
              <Button type="submit" variant={step.action === "off" ? "destructive" : "default"} disabled={busy}>
                {busy ? tr("One moment…") : step.action === "off" ? tr("Turn off") : tr("Get new codes")}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step.at === "codes" && (
          <div>
            <DialogHeader>
              <DialogTitle>{tr("Your new backup codes")}</DialogTitle>
              <DialogDescription>{tr("Each code signs you in once. The old ones no longer work. They are shown only now.")}</DialogDescription>
            </DialogHeader>
            <BackupCodes codes={step.codes} />
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>{tr("I’ve saved them")}</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
