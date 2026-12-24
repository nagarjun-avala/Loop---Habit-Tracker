import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsView } from "@/components/analytics/analytics-view";
import { AnalyticsSkeleton } from "@/components/skeletons/page-skeletons";

export const metadata: Metadata = { title: "Loop – Analytics" };

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsView />
    </Suspense>
  );
}
