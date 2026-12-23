"use client";

import * as React from "react";
import { api } from "@/lib/api";
import type { HabitDto } from "@/lib/api-types";
import { habitFromDto, skippedOptimistically, slippedOptimistically, toggledOptimistically, withAmount } from "@/lib/habit-mapper";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import type { Habit } from "@/lib/types";
import { tr } from "@/lib/i18n";

/**
 * The habits as they stood on `date`, and a way to check them off for that day.
 * For today this is simply the shared list; for a past day it is fetched on its own.
 * Editing a past day changes today's streaks too, so today's list is refreshed afterwards.
 */
export function useDayHabits(date: string) {
  const { today, habits: todayHabits, toggleHabit, toggleSkip: toggleTodaySkip, setSlip: setTodaySlip, setAmount: setTodayAmount, setNote: setTodayNote, syncToday } = useHabits();
  const isToday = !date || date === today;

  const [past, setPast] = React.useState<{ date: string; habits: Habit[] } | null>(null);
  const [error, setError] = React.useState<string>();
  const pastRef = React.useRef(past);
  pastRef.current = past;
  const inFlight = React.useRef(new Set<string>());

  React.useEffect(() => {
    if (isToday) return;
    let cancelled = false;
    setError(undefined);
    api
      .get<{ habits: HabitDto[] }>(`/habits?date=${date}`)
      .then((r) => !cancelled && setPast({ date, habits: r.habits.map(habitFromDto) }))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [date, isToday]);

  const loaded = isToday || past?.date === date;
  const habits = isToday ? todayHabits : loaded && past ? past.habits : [];

  const toggle = React.useCallback(
    async (id: string) => {
      if (isToday) return toggleHabit(id);
      const current = pastRef.current;
      const before = current?.date === date ? current.habits.find((h) => h.id === id) : undefined;
      if (!before || inFlight.current.has(id)) return;
      inFlight.current.add(id);

      const patch = (fn: (h: Habit) => Habit) =>
        setPast((p) => (p && p.date === date ? { ...p, habits: p.habits.map((h) => (h.id === id ? fn(h) : h)) } : p));
      const next = !before.done;
      patch((h) => toggledOptimistically(h, next));
      try {
        const dto = next ? await api.put<HabitDto>(`/habits/${id}/completions/${date}`) : await api.del<HabitDto>(`/habits/${id}/completions/${date}`);
        patch(() => habitFromDto(dto));
        void syncToday();
      } catch (e) {
        patch(() => before);
        notify(e instanceof Error ? e.message : tr("Couldn’t update that day. Try again."));
      } finally {
        inFlight.current.delete(id);
      }
    },
    [date, isToday, toggleHabit, syncToday]
  );

  const amountSeq = React.useRef(new Map<string, number>());
  const setAmount = React.useCallback(
    async (id: string, amount: number) => {
      if (isToday) return setTodayAmount(id, amount);
      const current = pastRef.current;
      const before = current?.date === date ? current.habits.find((h) => h.id === id) : undefined;
      if (!before?.goal || inFlight.current.has(id)) return;
      const seq = (amountSeq.current.get(id) ?? 0) + 1;
      amountSeq.current.set(id, seq);
      const patch = (fn: (h: Habit) => Habit) =>
        setPast((p) => (p && p.date === date ? { ...p, habits: p.habits.map((h) => (h.id === id ? fn(h) : h)) } : p));
      patch((h) => withAmount(h, amount));
      try {
        const dto = await api.put<HabitDto>(`/habits/${id}/progress/${date}`, { amount });
        if (amountSeq.current.get(id) === seq) patch(() => habitFromDto(dto));
        void syncToday();
      } catch (e) {
        if (amountSeq.current.get(id) === seq) patch(() => before);
        notify(e instanceof Error ? e.message : tr("Couldn’t update that day. Try again."));
      }
    },
    [date, isToday, setTodayAmount, syncToday]
  );

  const toggleSkip = React.useCallback(
    async (id: string) => {
      if (isToday) return toggleTodaySkip(id);
      const current = pastRef.current;
      const before = current?.date === date ? current.habits.find((h) => h.id === id) : undefined;
      if (!before || inFlight.current.has(id)) return;
      inFlight.current.add(id);
      const patch = (fn: (h: Habit) => Habit) =>
        setPast((p) => (p && p.date === date ? { ...p, habits: p.habits.map((h) => (h.id === id ? fn(h) : h)) } : p));
      const skip = !before.skipped;
      patch((h) => skippedOptimistically(h, skip));
      try {
        const dto = skip ? await api.put<HabitDto>(`/habits/${id}/skips/${date}`) : await api.del<HabitDto>(`/habits/${id}/skips/${date}`);
        patch(() => habitFromDto(dto));
        void syncToday();
      } catch (e) {
        patch(() => before);
        notify(e instanceof Error ? e.message : tr("Couldn’t update that day. Try again."));
      } finally {
        inFlight.current.delete(id);
      }
    },
    [date, isToday, toggleTodaySkip, syncToday]
  );

  // Habits to break: log a slip on the day shown (with an optional note), or take it back. Rejects on failure.
  const setSlip = React.useCallback(
    async (id: string, slip: boolean, note?: string) => {
      if (isToday) return setTodaySlip(id, slip, note);
      const current = pastRef.current;
      const before = current?.date === date ? current.habits.find((h) => h.id === id) : undefined;
      if (!before || inFlight.current.has(id)) return;
      inFlight.current.add(id);
      const patch = (fn: (h: Habit) => Habit) =>
        setPast((p) => (p && p.date === date ? { ...p, habits: p.habits.map((h) => (h.id === id ? fn(h) : h)) } : p));
      patch((h) => slippedOptimistically(h, slip));
      try {
        let dto = slip ? await api.put<HabitDto>(`/habits/${id}/slips/${date}`) : await api.del<HabitDto>(`/habits/${id}/slips/${date}`);
        const text = note?.trim();
        if (slip && text) dto = await api.put<HabitDto>(`/habits/${id}/notes/${date}`, { text });
        patch(() => habitFromDto(dto));
        void syncToday();
      } catch (e) {
        patch(() => before);
        notify(e instanceof Error ? e.message : tr("Couldn’t update that day. Try again."));
        throw e;
      } finally {
        inFlight.current.delete(id);
      }
    },
    [date, isToday, setTodaySlip, syncToday]
  );

  // Rejects on failure, so the note editor stays open with what was typed.
  const setNote = React.useCallback(
    async (id: string, text: string) => {
      if (isToday) return setTodayNote(id, text);
      const trimmed = text.trim();
      const dto = trimmed ? await api.put<HabitDto>(`/habits/${id}/notes/${date}`, { text: trimmed }) : await api.del<HabitDto>(`/habits/${id}/notes/${date}`);
      setPast((p) => (p && p.date === date ? { ...p, habits: p.habits.map((h) => (h.id === id ? habitFromDto(dto) : h)) } : p));
    },
    [date, isToday, setTodayNote]
  );

  return { habits, isToday, loading: !loaded && !error, error, toggle, setAmount, toggleSkip, setSlip, setNote };
}
