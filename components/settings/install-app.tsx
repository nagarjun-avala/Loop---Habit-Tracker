"use client";

import * as React from "react";
import { Check, Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";
import { promptInstall, useInstallState } from "@/lib/install";

const IOS_STEPS = [
  <>Tap <Share className="mx-0.5 inline h-4 w-4 align-[-2px]" aria-hidden /> <b>Share</b> in Safari’s toolbar</>,
  <>Choose <b>Add to Home Screen</b></>,
  <>Tap <b>Add</b></>,
];

/** Settings card for installing Loop as an app. Hidden where the browser can't install it. */
export function InstallApp() {
  const state = useInstallState();
  const [busy, setBusy] = React.useState(false);
  if (state === "unsupported") return null;

  const install = async () => {
    setBusy(true);
    try {
      await promptInstall();
    } finally {
      setBusy(false);
    }
  };

  const description =
    state === "ios" ? "Add Loop to your home screen. It opens full screen, like any other app."
    : state === "installed" ? undefined
    : "Add Loop to your computer or phone. It opens in its own window, like any other app.";

  return (
    <SectionCard title="Install Loop" description={description}>
      {state === "installed" && (
        <p className="flex items-center gap-3 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-4 w-4" aria-hidden />
          </span>
          Loop is installed on this device
        </p>
      )}
      {state === "prompt" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button onClick={() => void install()} disabled={busy}>
            <Download className="h-4 w-4" aria-hidden /> Install Loop
          </Button>
          <span className="text-sm text-muted-foreground">Free, no app store needed</span>
        </div>
      )}
      {state === "ios" && (
        <>
          <ol className="flex flex-col gap-3" aria-label="How to install on iPhone or iPad">
            {IOS_STEPS.map((step, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-primary dark:text-[#9FD3B4]" aria-hidden>
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[13px] text-muted-foreground">You’ll sign in once more inside the app. iPhones keep its sign-in separate from Safari.</p>
        </>
      )}
    </SectionCard>
  );
}
