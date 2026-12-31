import type { Metadata } from "next";
import { TasksView } from "@/components/tasks/tasks-view";

export const metadata: Metadata = { title: "Loop – To-dos" };

export default function TasksPage() {
  return <TasksView />;
}
