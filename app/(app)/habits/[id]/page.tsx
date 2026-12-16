import type { Metadata } from "next";
import { HabitHistoryView } from "@/components/history/habit-history-view";

export const metadata: Metadata = { title: "Loop – Habit history" };

export default async function HabitHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HabitHistoryView id={id} />;
}
