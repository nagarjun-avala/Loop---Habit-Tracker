"use client";

import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useHabits } from "@/lib/habits-context";
import type { Habit, TimeOfDay } from "@/lib/types";
import { HabitManageRow, type DragHandleProps } from "./habit-manage-row";
import { tr } from "@/lib/i18n";

// rows only move up and down
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** One group's habits on the Habits page, in the user's order. Drag a row by its handle (or use the keyboard) to move it. */
export function SortableHabitList({ group, habits }: { group: TimeOfDay; habits: Habit[] }) {
  const { reorderGroup } = useHabits();
  const sensors = useSensors(
    // a small move before a drag starts, so a tap on the handle doesn't count as a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = habits.map((h) => h.id);
  const nameOf = (id: string | number) => habits.find((h) => h.id === id)?.name ?? tr("habit");
  const place = (id: string | number | undefined) => tr("{done} of {total}", { done: ids.indexOf(String(id)) + 1, total: ids.length });

  const moved = (active: string | number, over?: string | number) => ({ name: nameOf(active), place: place(over ?? active) });
  const announcements: Announcements = {
    onDragStart: ({ active }) => tr("Picked up {name}. It is at position {place} in {group}.", { ...moved(active.id), group: tr(group) }),
    onDragOver: ({ active, over }) => (over ? tr("{name} moved to position {place}.", moved(active.id, over.id)) : undefined),
    onDragEnd: ({ active, over }) => (over ? tr("{name} dropped at position {place}.", moved(active.id, over.id)) : tr("{name} dropped.", { name: nameOf(active.id) })),
    onDragCancel: ({ active }) => tr("Moving {name} was cancelled.", { name: nameOf(active.id) }),
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    void reorderGroup(group, arrayMove(ids, from, to));
  };

  if (habits.length < 2) return <ul>{habits.map((h) => <HabitManageRow key={h.id} habit={h} />)}</ul>;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: tr("To move this habit, press space or enter, use the up and down arrow keys, then press space or enter again to drop it. Press escape to cancel."),
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul>{habits.map((h) => <SortableRow key={h.id} habit={h} />)}</ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ habit }: { habit: Habit }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id });
  const handle: DragHandleProps = { ref: setActivatorNodeRef, ...attributes, ...listeners };
  return (
    <HabitManageRow
      ref={setNodeRef}
      habit={habit}
      dragHandle={handle}
      dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    />
  );
}
