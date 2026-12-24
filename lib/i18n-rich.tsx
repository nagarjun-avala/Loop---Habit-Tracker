import * as React from "react";
import { fill, tr, type Vars } from "@/lib/i18n";

type Part = (inner: string) => React.ReactNode;

/**
 * A translated sentence with parts drawn as elements: trx("Read our <a>terms</a>", { a: (s) => <Link href="/terms">{s}</Link> }).
 * Tags don't nest. Placeholders inside and outside the tags are filled from `vars`.
 */
export function trx(text: string, parts: Record<string, Part>, vars?: Vars): React.ReactNode {
  const pieces = tr(text).split(/<(\w+)>(.*?)<\/\1>/);
  // split() gives: text, tag, inner, text, tag, inner, ...
  const out: React.ReactNode[] = [];
  const put = (s: string) => fill(s, vars);
  for (let i = 0; i < pieces.length; i += 3) {
    if (pieces[i]) out.push(put(pieces[i]!));
    const tag = pieces[i + 1];
    if (tag !== undefined) out.push(<React.Fragment key={i}>{parts[tag] ? parts[tag](put(pieces[i + 2] ?? "")) : put(pieces[i + 2] ?? "")}</React.Fragment>);
  }
  return out;
}
