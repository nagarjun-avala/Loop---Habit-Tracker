"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/ui/section-card";
import { MoodSetting } from "./mood-setting";
import { MoneySetting } from "./money-setting";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/layout/page-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { useSettings } from "@/lib/settings-context";
import { AppearanceSetting } from "./appearance-setting";
import { api } from "@/lib/api";
import { ChangeEmailDialog } from "./change-email-dialog";
import { BreakSetting } from "./break-setting";
import { DataExport } from "./data-export";
import { ImportDialog } from "./import-dialog";
import { DeleteAccountDialog } from "./delete-account-dialog";
import { InstallApp } from "./install-app";
import { InfoLinks } from "@/components/info/info-links";
import { LanguageRegionSetting } from "./language-region-setting";
import { PlanSetting } from "./plan-setting";
import { ReviewSetting } from "./review-setting";
import { SharedHabitsSetting } from "@/components/shared/shared-habits-setting";
import { SignedInDevices } from "./signed-in-devices";
import { SignInSecurity } from "./two-step-setting";
import { SleepGoalSetting } from "./sleep-goal-setting";
import { WaterSetting } from "./water-setting";
import { WeekStartSetting } from "./week-start-setting";

export function SettingsView() {
  const { settings, update, flush } = useSettings();
  const { user, logout, refreshUser } = useAuth();

  return (
    <>
      <PageHeader eyebrow="Saved to your account" title="Settings" actions={<ThemeToggle />} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <SectionCard title="Profile" description={`Your name is used in your daily greeting. Time zone: ${settings.timezone}.`}>
          <Field label="Your name" htmlFor="name">
            <Input id="name" maxLength={30} placeholder="e.g. Asha" value={settings.name} onChange={(e) => update({ name: e.target.value })} />
          </Field>
          <WeekStartSetting />
        </SectionCard>

        <SectionCard title="Appearance" description="Choose a theme, or follow your device.">
          <AppearanceSetting />
        </SectionCard>

        <SectionCard id="plan" title="Your plan" description="What your account includes. Everything you add to Loop stays yours on any plan." className="scroll-mt-24 lg:col-span-2">
          <PlanSetting />
        </SectionCard>

        <SectionCard title="Body and water" description="Used only to suggest your daily water target. Never shown anywhere else." className="lg:col-span-2">
          <WaterSetting />
        </SectionCard>

        <SectionCard title="Sleep goal" description="What the Sleep card on Today and the Sleep analytics measure each day against." className="lg:col-span-2">
          <SleepGoalSetting />
        </SectionCard>

        <SectionCard title="Mood" description="Never shown to other people, and never put in emails." className="lg:col-span-2">
          <MoodSetting />
        </SectionCard>

        <SectionCard id="money" title="Money" description="The currency for expenses and income, and the categories you pick from." className="scroll-mt-24 lg:col-span-2">
          <MoneySetting />
        </SectionCard>

        <SectionCard title="Language and region" description="How dates, times and numbers look across Loop and in reminder emails.">
          <LanguageRegionSetting />
        </SectionCard>

        <SectionCard title="Daily reminder" description="We’ll email you at this time on days you still have habits left, in your own time zone. Habits with their own reminder times get those instead. Turning this off stops all reminder emails.">
          <div className="flex items-center justify-between gap-4">
            <span className="text-base font-medium">Remind me each day</span>
            <Switch label="Daily reminder" checked={settings.reminderEnabled} onCheckedChange={(v) => update({ reminderEnabled: v })} />
          </div>
          {settings.reminderEnabled && user && !user.emailVerified && (
            <p className="mt-3 text-sm text-muted-foreground">Verify your email to start receiving reminders. We only send them to confirmed addresses.</p>
          )}
          <Field label="Reminder time" htmlFor="reminder-time" className="mt-4 max-w-xs">
            <Input
              id="reminder-time"
              type="time"
              disabled={!settings.reminderEnabled}
              value={settings.reminderTime}
              onChange={(e) => e.target.value && update({ reminderTime: e.target.value })}
            />
          </Field>
        </SectionCard>

        <SectionCard id="weekly-review" title="Weekly review" description="A look back at each finished week, on the first day of the next one." className="scroll-mt-24">
          <ReviewSetting />
        </SectionCard>

        <SectionCard id="shared-habits" title="Shared habits" description="Everyone who can see something in your Loop. A friend sees only whether you did that one habit, from the day they joined." className="scroll-mt-24 lg:col-span-2">
          <SharedHabitsSetting />
        </SectionCard>

        <SectionCard title="Account" description={user ? `${user.email} · ${user.emailVerified ? "Verified" : "Not verified"}` : undefined}>
          {user?.pendingEmail && (
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-accent-border bg-accent px-4 py-3 text-sm text-accent-foreground">
              <p className="min-w-[14rem] flex-1">
                Waiting for you to confirm <span className="font-semibold">{user.pendingEmail}</span>. Open the link we sent there to finish the change.
              </p>
              <Button
                variant="outline"
                className="min-h-9 px-4 text-sm"
                onClick={() => void api.del("/me/email").then(refreshUser)}
              >
                Cancel change
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <ChangeEmailDialog trigger={<Button variant="outline">Change email</Button>} />
            <Button variant="outline" onClick={() => void flush().then(logout)}>
              <LogOut className="h-4 w-4" aria-hidden /> Log out
            </Button>
          </div>
          <div className="mt-6 border-t pt-5">
            <p className="text-sm text-muted-foreground">Deleting your account removes all of your data.</p>
            <DeleteAccountDialog
              trigger={<Button variant="outline" className="mt-3 border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950">Delete account</Button>}
            />
          </div>
        </SectionCard>

        <SectionCard title="Take a break" description="Going away or unwell? Nothing is expected on these days, your streaks are kept, and no reminders are sent.">
          <BreakSetting />
        </SectionCard>

        <SectionCard title="Sign-in and security" description="How you sign in to Loop.">
          <SignInSecurity />
        </SectionCard>

        <SectionCard title="Signed-in devices" description="Browsers where you're signed in to Loop. Sign out any you don't recognise.">
          <SignedInDevices />
        </SectionCard>

        <SectionCard title="Your data" description="Download everything you’ve put into Loop, or bring habits in from a file. CSV comes as a ZIP of spreadsheets; JSON is one file that Loop can import again.">
          <DataExport />
          <div className="mt-5 border-t pt-4">
            <p className="text-sm font-semibold">Import</p>
            <p className="mb-3 text-sm text-muted-foreground">Loop backups, Loop Habit Tracker (Android) exports and spreadsheets (CSV). Nothing is deleted.</p>
            <ImportDialog />
          </div>
        </SectionCard>

        <InstallApp />
      </div>
      <InfoLinks className="mt-10" />
    </>
  );
}
