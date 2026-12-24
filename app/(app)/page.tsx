import { Suspense } from "react";
import { TodayView } from "@/components/habits/today-view";
import { TodaySkeleton } from "@/components/skeletons/page-skeletons";

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayView />
    </Suspense>
  );
}
