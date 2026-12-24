import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewView } from "@/components/review/review-view";
import { ReviewSkeleton } from "@/components/skeletons/page-skeletons";

export const metadata: Metadata = { title: "Loop – Weekly review" };

export default function ReviewPage() {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <ReviewView />
    </Suspense>
  );
}
