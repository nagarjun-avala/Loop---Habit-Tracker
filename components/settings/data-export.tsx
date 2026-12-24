"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { notify } from "@/lib/notify";
import { tr } from "@/lib/i18n";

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

  const run = async (format: Format) => {
    setBusy(format);
    try {
      const { blob, filename } = await api.download(`/me/export?format=${format}`, `loop-export.${format === "csv" ? "zip" : "json"}`);
      save(blob, filename);
    } catch (e) {
      notify(e instanceof ApiError && e.status === 429 ? e.message : tr("Couldn’t prepare your download. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" disabled={busy !== null} onClick={() => void run("csv")}>
        <Download className="h-4 w-4" aria-hidden /> {busy === "csv" ? tr("Preparing…") : tr("Download CSV")}
      </Button>
      <Button variant="outline" disabled={busy !== null} onClick={() => void run("json")}>
        <Download className="h-4 w-4" aria-hidden /> {busy === "json" ? tr("Preparing…") : tr("Download JSON")}
      </Button>
    </div>
  );
}
