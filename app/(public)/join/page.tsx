import type { Metadata } from "next";
import { Suspense } from "react";
import { JoinView } from "@/components/shared/join-view";

// the address holds the invite's secret: keep it out of search engines and out of the Referer header
export const metadata: Metadata = { title: "Loop – Share a habit", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function JoinPage() {
  return (
    <Suspense>
      <JoinView />
    </Suspense>
  );
}
