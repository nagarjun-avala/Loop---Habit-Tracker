import type { Metadata } from "next";
import { GoalDetail } from "@/components/savings/goal-detail";

export const metadata: Metadata = { title: "Loop – Goal" };

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GoalDetail id={id} />;
}
