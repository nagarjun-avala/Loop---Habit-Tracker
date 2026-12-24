"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { tr } from "@/lib/i18n";

/** Longest note the API keeps. */
export const MAX_NOTE_LENGTH = 500;

interface NoteDialogProps {
  habitName: string;
  note: string | null;
  /** Saves the note (empty text removes it). Rejecting keeps the dialog open with what was typed. */
  onSave: (text: string) => Promise<void>;
  trigger: React.ReactNode;
}

/** Write, change or remove the note on one habit's day. */
export function NoteDialog({ habitName, note, onSave, trigger }: NoteDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [saving, setSaving] = React.useState(false);
  const id = React.useId();

  const onOpenChange = (o: boolean) => {
    if (saving) return;
    setOpen(o);
    if (o) {
      setText(note ?? "");
      setError(undefined);
    }
  };

  const save = async (value: string) => {
    setSaving(true);
    setError(undefined);
    try {
      await onSave(value);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Couldn’t save the note. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const unchanged = text.trim() === (note ?? "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8">{note ? tr("Edit note") : tr("Add a note")}</DialogTitle>
          <DialogDescription>{habitName}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!unchanged) void save(text);
          }}
        >
          <label htmlFor={id} className="sr-only">{tr("Note")}</label>
          <textarea
            id={id}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/Cmd + Enter saves; Enter alone adds a line
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (!unchanged) void save(text);
              }
            }}
            maxLength={MAX_NOTE_LENGTH}
            rows={4}
            autoFocus
            placeholder={tr("How did it go?")}
            aria-invalid={!!error}
            aria-describedby={`${id}-count`}
            className="w-full resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-red-500"
          />
          <p id={`${id}-count`} className="mt-1 text-right text-xs text-muted-foreground">
            {text.length} / {MAX_NOTE_LENGTH}
          </p>
          {error && <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <DialogFooter className="mt-4">
            {note && (
              <Button type="button" variant="outline" className="sm:mr-auto" disabled={saving} onClick={() => void save("")}>
                {tr("Remove note")}
              </Button>
            )}
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>{tr("Cancel")}</Button>
            </DialogClose>
            <Button type="submit" disabled={saving || unchanged}>{saving ? tr("Saving…") : tr("Save note")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
