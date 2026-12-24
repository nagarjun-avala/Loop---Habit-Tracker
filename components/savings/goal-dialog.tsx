"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { RepeatFields, ruleForUnit } from "@/components/repeat/repeat-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDay, weekdayName } from "@/lib/format";
import { HABIT_COLOR_KEYS, HABIT_COLORS, type HabitColor } from "@/lib/habit-look";
import { amountText, bumpMoney, currencySymbol, formatMoney, parseAmount } from "@/lib/money";
import { ordinal, type RepeatRule } from "@/lib/repeat";
import { everyText, gapText, GOAL_ICON_KEYS, GOAL_ICONS, planPreview, type Goal, type GoalIcon, type GoalView } from "@/lib/savings";
import { cn } from "@/lib/utils";
import { AmountBox, selectClass } from "./parts";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

const ICONS_SHOWN = 7;
const OPTION = "flex items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const addDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

interface GoalDialogProps {
  open: boolean;
  onClose: () => void;
  /** Change this one; left out, make a new one. */
  goal?: Goal;
  today: string;
  currency: string;
  onSaved?: (view: GoalView) => void;
}

/** Make a goal, or change one. */
export function GoalDialog({ open, onClose, ...props }: GoalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">{open && <GoalForm onClose={onClose} {...props} />}</DialogContent>
    </Dialog>
  );
}

type When = "monthly" | "weekly" | "custom";

/** The simple choice a rule is, when it is one: a day of every month, or a weekday of every week. */
function whenOf(rule: RepeatRule): { when: When; day: number; weekday: number } {
  const day = rule.monthly?.kind === "days" && rule.monthly.days.length === 1 ? rule.monthly.days[0]! : null;
  if (rule.unit === "month" && rule.every === 1 && day) return { when: "monthly", day, weekday: 1 };
  if (rule.unit === "week" && rule.every === 1 && rule.weekdays?.length === 1) return { when: "weekly", day: 1, weekday: rule.weekdays[0]! };
  return { when: "custom", day: 1, weekday: 1 };
}

function GoalForm({ goal, today, currency, onClose, onSaved }: Omit<GoalDialogProps, "open">) {
  const weekStartsOn = useAuth().user?.weekStartsOn ?? 1;
  const [name, setName] = React.useState(goal?.name ?? "");
  const [icon, setIcon] = React.useState<GoalIcon>(goal?.icon ?? "piggy-bank");
  const [color, setColor] = React.useState<HabitColor>(goal?.color ?? "green");
  const [allIcons, setAllIcons] = React.useState(false);
  const [target, setTarget] = React.useState(goal ? amountText(goal.target) : "");
  const [date, setDate] = React.useState(goal?.date ?? "");
  const [already, setAlready] = React.useState("");
  const [auto, setAuto] = React.useState(!!goal?.schedule);
  const [autoAmount, setAutoAmount] = React.useState(goal?.schedule ? amountText(goal.schedule.amount) : "");
  const first = goal?.schedule ? whenOf(goal.schedule.rule) : { when: "monthly" as When, day: 1, weekday: 1 };
  const [when, setWhen] = React.useState<When>(first.when);
  const [day, setDay] = React.useState(first.day);
  const [weekday, setWeekday] = React.useState(first.weekday);
  const [custom, setCustom] = React.useState<RepeatRule>(goal?.schedule?.rule ?? ruleForUnit("month", 1, today));
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const start = goal?.schedule?.rule.start ?? today;
  const rule: RepeatRule =
    when === "monthly" ? { unit: "month", every: 1, start, monthly: { kind: "days", days: [day] } }
    : when === "weekly" ? { unit: "week", every: 1, start, weekdays: [weekday] }
    : custom;
  const symbol = currencySymbol(currency);
  const targetMinor = parseAmount(target);
  const autoMinor = parseAmount(autoAmount);
  const saved = goal ? goal.status.saved : (parseAmount(already) ?? 0);
  const toGo = targetMinor === null ? null : targetMinor - saved;

  const iconKeys = allIcons ? GOAL_ICON_KEYS : [...new Set([icon, ...GOAL_ICON_KEYS])].slice(0, ICONS_SHOWN);

  let hint: React.ReactNode = null;
  if (toGo !== null && toGo > 0 && auto && autoMinor) {
    // a schedule already running goes on from its own next day (today's amount may be in already)
    const from = goal?.schedule?.next ?? (goal ? addDay(today) : today);
    const p = planPreview(toGo, autoMinor, rule, from, date || null, weekStartsOn);
    const makesIt = date && p.finishOn ? p.finishOn <= date : null;
    const gap = date && p.finishOn ? gapText(p.finishOn, date) : "";
    hint = (
      <>
        {date && p.needEach !== null && <>{trx("You need <b>{amount} {every}</b> to make it.", { b: (s) => <b>{s}</b> }, { amount: formatMoney(p.needEach, currency), every: everyText(rule) })}{" "}</>}
        {date && p.needEach === null && !p.finishOn && <>{tr("No amount is due before {date}.", { date: formatDay(date) })}{" "}</>}
        {!p.finishOn
          ? tr("At {amount} this takes a very long time.", { amount: formatMoney(autoMinor, currency) })
          : gap && makesIt !== null
            ? trx("At {amount} you’ll be done by <b>{date}</b>, {gap}.", { b: (s) => <b>{s}</b> }, { amount: formatMoney(autoMinor, currency), date: formatDay(p.finishOn), gap })
            : trx("At {amount} you’ll be done by <b>{date}</b>.", { b: (s) => <b>{s}</b> }, { amount: formatMoney(autoMinor, currency), date: formatDay(p.finishOn) })}
      </>
    );
  } else if (toGo !== null && toGo > 0 && date && date > today) {
    const months = Math.max(1, (Date.parse(date) - Date.parse(today)) / 86_400_000 / 30.4375);
    hint = trx("That’s about <b>{amount} a month</b> until {date}.", { b: (s) => <b>{s}</b> }, { amount: formatMoney(Math.min(toGo, Math.ceil(toGo / months / 100) * 100), currency), date: formatDay(date) });
  } else if (toGo !== null && toGo <= 0) hint = <>{tr("You already have enough for this one.")}</>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(tr("Give the goal a name."));
    if (targetMinor === null) return setError(tr("Enter how much you need, with at most 2 decimals."));
    if (date && date <= today && date !== goal?.date) return setError(tr("Pick a day after today."));
    if (!goal && already.trim() && !parseAmount(already) && Number(already) !== 0) return setError(tr("Enter what you’ve already saved as an amount, or leave it empty."));
    if (auto && autoMinor === null) return setError(tr("Enter how much to set aside each time."));
    setBusy(true);
    setError(undefined);
    const schedule = auto ? { amount: autoMinor!, rule } : null;
    const body = { name: name.trim(), icon, color, target: targetMinor, date: date || null, schedule };
    try {
      const view = goal
        ? await api.patch<GoalView>(`/money/goals/${goal.id}`, body)
        : await api.post<GoalView>("/money/goals", { ...body, alreadySaved: parseAmount(already) });
      bumpMoney();
      onSaved?.(view);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t save the goal. Try again."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle>{goal ? tr("Edit goal") : tr("New goal")}</DialogTitle>
        <DialogDescription>{goal ? tr("What’s already saved stays as it is.") : tr("What are you saving for?")}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <Field label={tr("Name")} htmlFor="goal-name">
          <Input id="goal-name" autoFocus={!goal} maxLength={60} placeholder={tr("e.g. Goa trip")} value={name} onChange={(e) => (setName(e.target.value), setError(undefined))} />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold" id="goal-icon-label">{tr("Icon and colour")}</span>
          <div role="radiogroup" aria-label={tr("Icon")} className="grid grid-cols-6 gap-1.5 min-[400px]:grid-cols-8">
            {iconKeys.map((k) => {
              const { Icon, label } = GOAL_ICONS[k];
              const on = icon === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} aria-label={tr(label)} title={tr(label)} onClick={() => setIcon(k)} className={cn(OPTION, "h-11", on ? cn(HABIT_COLORS[color].badge, "ring-2 ring-primary ring-offset-2 ring-offset-card") : "border text-muted-foreground hover:bg-muted hover:text-foreground")}>
                  <Icon className="h-5 w-5" aria-hidden />
                </button>
              );
            })}
            <button type="button" aria-expanded={allIcons} aria-label={allIcons ? tr("Fewer icons") : tr("More icons")} onClick={() => setAllIcons((a) => !a)} className={cn(OPTION, "h-11 border text-muted-foreground hover:bg-muted")}>
              <ChevronDown className={cn("h-4 w-4 transition-transform", allIcons && "rotate-180")} aria-hidden />
            </button>
          </div>
          {allIcons && (
            <div role="radiogroup" aria-label={tr("Colour")} className="flex flex-wrap gap-1.5">
              {HABIT_COLOR_KEYS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={tr(HABIT_COLORS[c].label)} title={tr(HABIT_COLORS[c].label)} onClick={() => setColor(c)} className={cn(OPTION, "h-9 w-9 rounded-full", HABIT_COLORS[c].swatch, color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}>
                  {color === c && <Check className="h-4 w-4 text-white" strokeWidth={3} aria-hidden />}
                </button>
              ))}
            </div>
          )}
        </div>

        <Field label={tr("How much do you need?")} htmlFor="goal-target">
          <AmountBox id="goal-target" symbol={symbol} value={target} onChange={(v) => (setTarget(v), setError(undefined))} />
        </Field>

        <div className={cn("grid gap-3", goal ? "grid-cols-1" : "grid-cols-1 min-[400px]:grid-cols-2")}>
          <Field label={tr("By when (optional)")} htmlFor="goal-date">
            <Input id="goal-date" type="date" min={addDay(today)} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {!goal && (
            <Field label={tr("Already saved (optional)")} htmlFor="goal-already">
              <Input id="goal-already" inputMode="decimal" autoComplete="off" placeholder={`${symbol} 0`} value={already} onChange={(e) => setAlready(e.target.value)} />
            </Field>
          )}
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">{tr("Set aside automatically")}</p>
            <p className="text-sm text-muted-foreground">{tr("Record an amount on a schedule until you get there.")}</p>
          </div>
          <Switch label={tr("Set aside automatically")} checked={auto} onCheckedChange={setAuto} />
        </div>

        {auto && (
          <div className="flex flex-col gap-3 rounded-2xl border p-4" role="group" aria-label={tr("Schedule")}>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("Amount each time")} htmlFor="goal-auto-amount">
                <Input id="goal-auto-amount" inputMode="decimal" autoComplete="off" placeholder={`${symbol} 0`} value={autoAmount} onChange={(e) => (setAutoAmount(e.target.value), setError(undefined))} />
              </Field>
              <Field label={tr("How often")} htmlFor="goal-when">
                <select id="goal-when" value={when} onChange={(e) => setWhen(e.target.value as When)} className={selectClass}>
                  <option value="monthly">{tr("Every month")}</option>
                  <option value="weekly">{tr("Every week")}</option>
                  <option value="custom">{tr("Custom…")}</option>
                </select>
              </Field>
            </div>
            {when === "monthly" && (
              <Field label={tr("Day of the month")} htmlFor="goal-day">
                <select id="goal-day" value={day} onChange={(e) => setDay(Number(e.target.value))} className={selectClass}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d > 28 ? tr("The {day} (or the last day)", { day: ordinal(d) }) : tr("The {day}", { day: ordinal(d) })}</option>)}
                </select>
              </Field>
            )}
            {when === "weekly" && (
              <Field label={tr("Day of the week")} htmlFor="goal-weekday">
                <select id="goal-weekday" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))} className={selectClass}>
                  {Array.from({ length: 7 }, (_, i) => (weekStartsOn + i) % 7).map((d) => <option key={d} value={d}>{weekdayName(d)}</option>)}
                </select>
              </Field>
            )}
            {when === "custom" && <RepeatFields idPrefix="goal-repeat" value={custom} onChange={setCustom} weekStartsOn={weekStartsOn} from={today} />}
            <p className="text-[13px] text-muted-foreground">{tr("Loop records it on the day. You move the money in your bank.")}</p>
          </div>
        )}

        {hint && <p className="rounded-xl bg-accent px-3.5 py-3 text-sm" aria-live="polite">{hint}</p>}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : goal ? tr("Save changes") : tr("Create goal")}</Button>
      </DialogFooter>
    </form>
  );
}
