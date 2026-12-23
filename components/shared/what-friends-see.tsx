import { Check, EyeOff } from "lucide-react";

/** The promise made on both sides of an invite: exactly what each friend sees, and what they never do. */
export function WhatFriendsSee({ from }: { from: string }) {
  return (
    <div className="rounded-2xl border px-4 py-3.5 text-sm">
      <p className="font-semibold">What you’ll both see {from}</p>
      <ul className="mt-2.5 flex flex-col gap-2">
        {["Each other’s name", "Whether each of you did this habit each day", "The streak you build together"].map((t) => (
          <li key={t} className="flex gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {t}
          </li>
        ))}
        <li className="flex gap-2.5 text-muted-foreground">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Never your notes, amounts, email, other habits or anything else in Loop
        </li>
      </ul>
    </div>
  );
}
