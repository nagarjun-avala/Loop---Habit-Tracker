"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import type { TaskRepeat } from "@/lib/repeat";
import type { LoadStatus } from "@/lib/settings-context";
import type { Task } from "@/lib/types";
import { tr } from "@/lib/i18n";

/** A repeat as it is sent: the rule's start may be left out (the task's date). */
export type TaskRepeatInput = Omit<TaskRepeat, "rule"> & { rule: Omit<TaskRepeat["rule"], "start"> & { start?: string } };

export interface TaskInput {
  title: string;
  date: string | null;
  time: string | null;
  repeat: TaskRepeatInput | null;
}

interface TasksResponse {
  today: string;
  open: Task[];
  doneToday: Task[];
}

interface TasksContextValue {
  /** Open tasks, soonest first, undated last. */
  open: Task[];
  /** Tasks ticked today (a repeating one is also in `open`, on its next date). */
  doneToday: Task[];
  today: string;
  status: LoadStatus;
  /** Bumps after every change, so lists that read the API themselves (Done, past days) can refetch. */
  version: number;
  reload: () => Promise<void>;
  addTask: (input: TaskInput) => Promise<void>;
  updateTask: (id: string, input: Partial<TaskInput>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  /** Tick it today, or undo today's tick if it was ticked today. */
  toggleTask: (task: Task) => Promise<void>;
}

const TasksContext = React.createContext<TasksContextValue | null>(null);

/** Was it ticked today (so its box shows ticked, and a click undoes it)? */
export const tickedToday = (task: Task, today: string) => task.lastDoneOn === today;

/** What's still to do today: tasks from earlier days, and today's. */
export function tasksLeft(open: Task[], today: string) {
  const left = open.filter((t) => t.date && t.date <= today && !tickedToday(t, today));
  return { overdue: left.filter((t) => t.date !== today), dueToday: left.filter((t) => t.date === today) };
}

export function TasksProvider({ children }: { children: React.ReactNode }) {
  const { today: habitsToday, status: habitsStatus } = useHabits();
  const [data, setData] = React.useState<TasksResponse>({ today: "", open: [], doneToday: [] });
  const [status, setStatus] = React.useState<LoadStatus>("loading");
  const [version, setVersion] = React.useState(0);
  const busy = React.useRef(new Set<string>());

  const reload = React.useCallback(async () => {
    try {
      setData(await api.get<TasksResponse>("/tasks"));
      setStatus("ready");
      setVersion((v) => v + 1);
    } catch {
      setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, []);

  // after the habits (which set up the time zone), and again whenever their day rolls over at midnight
  React.useEffect(() => {
    if (habitsStatus === "ready" && habitsToday) void reload();
  }, [habitsStatus, habitsToday, reload]);

  const addTask = React.useCallback(async (input: TaskInput) => {
    await api.post<Task>("/tasks", input);
    await reload();
  }, [reload]);

  const updateTask = React.useCallback(async (id: string, input: Partial<TaskInput>) => {
    await api.patch<Task>(`/tasks/${id}`, input);
    await reload();
  }, [reload]);

  const deleteTask = React.useCallback(async (id: string) => {
    try {
      await api.del(`/tasks/${id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : tr("Couldn’t delete that to-do. Try again."));
    }
    await reload();
  }, [reload]);

  const toggleTask = React.useCallback(async (task: Task) => {
    if (busy.current.has(task.id)) return;
    busy.current.add(task.id);
    const undo = tickedToday(task, data.today);
    // show the tick straight away; the reload puts the task on its next date
    setData((d) => {
      const marked = { ...task, lastDoneOn: undo ? null : d.today };
      return {
        ...d,
        open: undo ? d.open : d.open.filter((t) => t.id !== task.id || !!t.repeat).map((t) => (t.id === task.id ? marked : t)),
        doneToday: undo ? d.doneToday.filter((t) => t.id !== task.id) : [...d.doneToday.filter((t) => t.id !== task.id), marked],
      };
    });
    try {
      if (undo) await api.del(`/tasks/${task.id}/done`);
      else await api.post(`/tasks/${task.id}/done`, {});
    } catch (err) {
      notify(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
    } finally {
      busy.current.delete(task.id);
      await reload();
    }
  }, [data.today, reload]);

  const value = React.useMemo(
    () => ({ open: data.open, doneToday: data.doneToday, today: data.today || habitsToday, status, version, reload, addTask, updateTask, deleteTask, toggleTask }),
    [data, habitsToday, status, version, reload, addTask, updateTask, deleteTask, toggleTask]
  );
  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks() {
  const ctx = React.useContext(TasksContext);
  if (!ctx) throw new Error("useTasks must be used inside TasksProvider");
  return ctx;
}
