"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { notify } from "@/lib/notify";
import { tr } from "@/lib/i18n";
import type { PeriodAnswer } from "@/lib/period";

type Format = "json" | "csv";

/** Saves a file the page already holds, as if it were a normal download. */
export function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Download everything in the account: one JSON file, or a ZIP of spreadsheet-ready CSV files. */
export function DataExport() {
  const [busy, setBusy] = React.useState<Format | null>(null);

  // asked only of people who track their period: a backup often goes somewhere other people can see
  const [tracks, setTracks] = React.useState(false);
  const [period, setPeriod] = React.useState(true);
  React.useEffect(() => {
    let cancelled = false;
    api.get<PeriodAnswer>("/period").then((p) => !cancelled && setTracks(!!p.settings), () => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const run = async (format: Format) => {
    setBusy(format);
    try {
      const { blob, filename } = await api.download(`/me/export?format=${format}${tracks && !period ? "&period=false" : ""}`, `loop-export.${format === "csv" ? "zip" : "json"}`);
      save(blob, filename);
    } catch (e) {
      notify(e instanceof ApiError && e.status === 429 ? e.message : tr("Couldn’t prepare your download. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      {tracks && (
        <label className="mb-3 flex min-h-10 items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={period} onChange={(e) => setPeriod(e.target.checked)} className="h-5 w-5 accent-primary" />
          {tr("Include my period data")}
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled={busy !== null} onClick={() => void run("csv")}>
          <Download className="h-4 w-4" aria-hidden /> {busy === "csv" ? tr("Preparing…") : tr("Download CSV")}
        </Button>
        <Button variant="outline" disabled={busy !== null} onClick={() => void run("json")}>
          <Download className="h-4 w-4" aria-hidden /> {busy === "json" ? tr("Preparing…") : tr("Download JSON")}
        </Button>
      </div>
    </div>
  );
}
