"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { notify } from "@/lib/notify";
import { useTasks } from "@/lib/tasks-context";
import { tr } from "@/lib/i18n";

/** "+ Add a task for today": type and press Enter. */
export function QuickAddTask({ date, label = tr("Add a to-do for today") }: { date: string; label?: string }) {
  const { addTask } = useTasks();
  const [title, setTitle] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t || saving) return;
    setSaving(true);
    try {
      await addTask({ title: t, date, time: null, repeat: null });
      setTitle("");
    } catch (err) {
      notify(err instanceof Error ? err.message : tr("Couldn’t add that to-do. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 flex items-center gap-2.5 rounded-xl border border-dashed border-input px-3.5 focus-within:border-solid focus-within:ring-2 focus-within:ring-ring">
      <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        aria-label={label}
        placeholder={label}
        maxLength={120}
        value={title}
        disabled={saving}
        onChange={(e) => setTitle(e.target.value)}
        className="h-11 min-w-0 flex-1 bg-transparent text-[15px] placeholder:text-muted-foreground focus:outline-none"
      />
    </form>
  );
}
