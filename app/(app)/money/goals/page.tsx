import type { Metadata } from "next";
import { GoalsList } from "@/components/savings/goals-list";

export const metadata: Metadata = { title: "Loop – Goals" };

export default function GoalsPage() {
  return <GoalsList />;
}
