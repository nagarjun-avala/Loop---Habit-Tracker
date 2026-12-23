"use client";

import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Repeat, Search, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatDayMonth, formatLongDate, formatMonth, formatMonthShort, formatShortDate } from "@/lib/format";
import {
  bumpMoney, categoryIndex, categoryLabel, formatMoney, OVERALL, PAID_WITH_LABEL, percentChange, useMoneyMeta,
  type BudgetStatus, type CategoryTotal, type MoneyEntry, type MoneyMeta, type MonthView,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import { GoalsCard } from "@/components/savings/goals-card";
import { MoneyTabs } from "@/components/savings/parts";
import { BudgetsDialog } from "./budgets-dialog";
import { CategoryBadge } from "./category-badge";
import { EntryDialog, type EntryDialogTarget } from "./entry-dialog";

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
};

type Filter = "All" | "Expenses" | "Income";

/** The Money page: one month at a time. */
export function MoneyView() {
  const { meta, version, error: metaError } = useMoneyMeta();
  const [month, setMonth] = React.useState<string | null>(null);
  const [view, setView] = React.useState<MonthView>();
  const [error, setError] = React.useState<string>();
  const [dialog, setDialog] = React.useState<EntryDialogTarget | null>(null);
  const [budgets, setBudgets] = React.useState(false);
  const [undo, setUndo] = React.useState<MoneyEntry | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    api.get<MonthView>(`/money/month${month ? `?month=${month}` : ""}`).then(
      (v) => !cancelled && (setView(v), setError(undefined)),
      (e: Error) => !cancelled && setError(e.message)
    );
    return () => {
      cancelled = true;
    };
  }, [month, version]);

  React.useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  const restore = async () => {
    if (!undo) return;
    const { kind, amount, category, subcategory, paidWith, note, date } = undo;
    setUndo(null);
    await api.post("/money/entries", { kind, amount, category, subcategory, paidWith, note, date }).catch(() => {});
    bumpMoney();
  };

  const current = view?.month ?? month;
  const thisMonth = view?.today.slice(0, 7);
  const earliest = view ? `${Number(view.today.slice(0, 4)) - 5}${view.today.slice(4, 7)}` : null;
  if ((error && !view) || metaError) {
    return (
      <>
        <PageHeader title="Money" />
        <EmptyState icon={Wallet} title="Couldn’t load your money" description={error ?? "Check your connection and try again."} action={<Button onClick={() => bumpMoney()}>Try again</Button>} />
      </>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-sm:w-full">
          <p className="text-sm text-muted-foreground">{view ? formatLongDate(view.today) : " "}</p>
          <div className="mt-1 flex items-center gap-3 max-sm:flex-wrap">
            <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Previous month" disabled={!current || !earliest || current <= earliest} onClick={() => current && setMonth(shiftMonth(current, -1))}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <h1 className="min-w-0 flex-[1_1_160px] text-2xl font-semibold min-[380px]:text-3xl sm:min-w-[10ch] sm:flex-none md:text-[40px] md:leading-tight">{current ? formatMonth(current) : "Money"}</h1>
            <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Next month" disabled={!current || !thisMonth || current >= thisMonth} onClick={() => current && setMonth(shiftMonth(current, 1))}>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
            {current && thisMonth && current !== thisMonth && (
              <Button variant="ghost" className="min-h-10 px-3 text-sm" onClick={() => setMonth(thisMonth)}>This month</Button>
            )}
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <MoneyTabs active="month" className="w-full sm:w-auto" />
          <Button variant="outline" onClick={() => setDialog({ mode: "new", kind: "Income" })}>+ Income</Button>
          <Button onClick={() => setDialog({ mode: "new", kind: "Expense" })}>+ Expense</Button>
        </div>
      </header>

      {!view || !meta ? (
        <MoneySkeletonBody />
      ) : (
        <MonthBody view={view} meta={meta} onOpen={setDialog} onBudgets={() => setBudgets(true)} />
      )}

      {undo && meta && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-foreground px-4 py-3 text-sm text-background shadow-lg md:bottom-8">
          <span>Deleted {formatMoney(undo.amount, meta.currency)} {undo.kind === "Expense" ? "expense" : "income"}.</span>
          <button type="button" onClick={() => void restore()} className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Undo</button>
        </div>
      )}

      <EntryDialog target={dialog} onClose={() => setDialog(null)} today={view?.today ?? new Date().toISOString().slice(0, 10)} onDone={({ deleted }) => deleted && setUndo(deleted)} />
      {meta && <BudgetsDialog open={budgets} onOpenChange={setBudgets} meta={meta} />}
    </>
  );
}

function Kpi({ label, value, change, tone }: { label: string; value: string; change: React.ReactNode; tone?: "income" }) {
  return (
    <Card className="flex flex-col gap-1 px-4 sm:px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("font-display font-bold leading-tight [overflow-wrap:anywhere] sm:text-[28px]", value.length > 8 ? "text-base min-[380px]:text-[22px]" : "text-[22px] min-[380px]:text-[28px]", tone === "income" && "text-success")}>{value}</p>
      <p className="text-[13px] text-muted-foreground">{change}</p>
    </Card>
  );
}

/** "+6% vs November": green when it's the good direction (more income, less spending). */
function Change({ pct, good, suffix }: { pct: number | null; good: "up" | "down"; suffix: string }) {
  if (pct === null) return <>{suffix ? `Nothing ${suffix.replace(/^vs /, "in ")} to compare` : ""}</>;
  const better = good === "up" ? pct >= 0 : pct <= 0;
  return (
    <>
      <span className={cn("font-semibold", better ? "text-success" : "text-red-700 dark:text-red-400")}>{pct > 0 ? "+" : pct < 0 ? "−" : ""}{Math.abs(pct)}%</span> {suffix}
    </>
  );
}

/** Under "Left": what goals took this month, and what that leaves free. */
function LeftAfterGoals({ view }: { view: MonthView }) {
  const { setAside, released, free } = view.goals ?? { setAside: 0, released: 0, free: view.left };
  const money = (n: number) => formatMoney(n, view.currency, { whole: true });
  if (!setAside && !released) return <>Income minus spent</>;
  return (
    <>
      {setAside > 0 && `${money(setAside)} to goals, `}
      {setAside < 0 && `${money(-setAside)} from goals, `}
      <span className="font-semibold text-foreground">{money(free)} free</span>
    </>
  );
}

function MonthBody({ view, meta, onOpen, onBudgets }: { view: MonthView; meta: MoneyMeta; onOpen: (t: EntryDialogTarget) => void; onBudgets: () => void }) {
  const index = React.useMemo(() => categoryIndex(meta.categories), [meta.categories]);
  const prevName = formatMonth(shiftMonth(view.month, -1)).split(" ")[0];
  const inProgress = view.month === view.today.slice(0, 7);
  const cur = view.currency;
  const nothing = view.entries.length === 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Kpi label="Income" tone="income" value={formatMoney(view.income, cur, { whole: true })} change={<Change pct={view.previous.hasData ? percentChange(view.income, view.previous.income) : null} good="up" suffix={`vs ${prevName}`} />} />
        <Kpi label="Spent" value={formatMoney(view.spent, cur, { whole: true })} change={<Change pct={view.previous.hasData ? percentChange(view.spent, view.previous.spentSoFar) : null} good="down" suffix={inProgress ? `vs this point in ${prevName}` : `vs ${prevName}`} />} />
        <Kpi label="Left" value={formatMoney(view.left, cur, { whole: true })} change={<LeftAfterGoals view={view} />} />
        <Kpi
          label="Savings rate"
          value={view.savingsRate === null ? "–" : `${view.savingsRate}%`}
          change={view.savingsRate === null ? "Shows once you add income" : view.previous.savingsRate === null ? "Share of income kept" : (
            <>
              <span className={cn("font-semibold", view.savingsRate >= view.previous.savingsRate ? "text-success" : "text-red-700 dark:text-red-400")}>
                {view.savingsRate >= view.previous.savingsRate ? "+" : "−"}{Math.abs(view.savingsRate - view.previous.savingsRate)} pts
              </span>{" "}
              vs {prevName}
            </>
          )}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* on a phone the side cards sit between the main ones (budgets after categories), not after a long list */}
        <div className="contents min-w-0 flex-col gap-6 lg:flex">
          {nothing ? (
            <Card className="order-1 px-5 py-8 md:px-7">
              <EmptyState
                icon={Wallet}
                title={inProgress ? "Nothing logged this month yet" : `Nothing logged in ${formatMonth(view.month)}`}
                description="Add what you spend and earn to see where your money goes. Rent and salary can repeat on their own."
                action={<Button onClick={() => onOpen({ mode: "new", kind: "Expense" })}>+ Add your first expense</Button>}
              />
            </Card>
          ) : (
            <>
              <div className="order-1 min-w-0 empty:hidden"><CategoryCard view={view} index={index} /></div>
              <div className="order-3 min-w-0 empty:hidden"><DailyCard view={view} /></div>
              <div className="order-5 min-w-0 empty:hidden"><EntriesCard view={view} meta={meta} index={index} onOpen={onOpen} /></div>
            </>
          )}
        </div>
        <aside className="contents flex-col gap-6 lg:flex">
          <div className="order-2 min-w-0 empty:hidden"><BudgetsCard view={view} meta={meta} index={index} onEdit={onBudgets} /></div>
          <div className="order-3 min-w-0 empty:hidden"><GoalsCard /></div>
          <div className="order-4 min-w-0 empty:hidden"><ComingUpCard view={view} meta={meta} index={index} onOpen={onOpen} /></div>
        </aside>
      </div>
    </>
  );
}

function CategoryCard({ view, index }: { view: MonthView; index: ReturnType<typeof categoryIndex> }) {
  const [kind, setKind] = React.useState<"Spending" | "Income">("Spending");
  const [open, setOpen] = React.useState<string | null>(null);
  const rows: CategoryTotal[] = kind === "Spending" ? view.expenseCategories : view.incomeCategories;
  const total = kind === "Spending" ? view.spent : view.income;
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold">{kind === "Spending" ? "Spending by category" : "Income by category"}</h2>
          <p className="text-sm text-muted-foreground">{formatMoney(total, view.currency)} this month{rows.some((r) => r.subcategories.length) ? " · tap a category for its subcategories" : ""}</p>
        </div>
        <div role="radiogroup" aria-label="Show" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 text-sm">
          {(["Spending", "Income"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => (setKind(k), setOpen(null))} className={cn("min-h-9 rounded-lg px-3", kind === k ? "bg-card font-semibold shadow-sm" : "text-muted-foreground")}>{k}</button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">No {kind === "Spending" ? "spending" : "income"} this month.</p>
      ) : (
        <ul className="mt-4 flex flex-col">
          {rows.map((r) => {
            const info = index.get(r.key);
            const expandable = r.subcategories.length > 0;
            const isOpen = open === r.key;
            const name = info?.name ?? "Other";
            const bar = (
              <>
                <CategoryBadge icon={info?.category.icon ?? "circle-dot"} color={info?.category.color ?? "slate"} size="sm" />
                <span className="flex min-w-0 items-center gap-1 text-[15px]">
                  <span className="truncate">{name}</span>
                  {expandable && <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden />}
                </span>
                <span className="hidden h-3 rounded-md bg-muted sm:block" aria-hidden>
                  <span className="block h-full rounded-md bg-primary dark:bg-success" style={{ width: `${(r.amount / max) * 100}%` }} />
                </span>
                <span className="text-right text-[15px] font-semibold tabular-nums">{formatMoney(r.amount, view.currency, { whole: true })}</span>
                <span className="text-right text-[13px] text-muted-foreground tabular-nums">{r.percent}%</span>
              </>
            );
            const grid = "grid grid-cols-[28px_minmax(0,1fr)_auto_44px] items-center gap-3 py-2 sm:grid-cols-[28px_150px_minmax(0,1fr)_96px_44px]";
            return (
              <li key={r.key}>
                {expandable ? (
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.key)} className={cn(grid, "w-full rounded-lg text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{bar}</button>
                ) : (
                  <div className={grid}>{bar}</div>
                )}
                {isOpen && (
                  <ul className="mb-1" aria-label={`${name} by subcategory`}>
                    {r.subcategories.map((s) => (
                      <li key={s.key ?? "none"} className="grid grid-cols-[28px_minmax(0,1fr)_auto_44px] items-center gap-3 py-1 text-sm text-muted-foreground sm:grid-cols-[28px_150px_minmax(0,1fr)_96px_44px]">
                        <span />
                        <span className="truncate pl-3">{s.key ? (index.get(s.key)?.name ?? "Other") : "Other"}</span>
                        <span className="hidden h-2 rounded bg-muted sm:block" aria-hidden><span className="block h-full rounded bg-primary opacity-50 dark:bg-success" style={{ width: `${(s.amount / max) * 100}%` }} /></span>
                        <span className="text-right tabular-nums">{formatMoney(s.amount, view.currency, { whole: true })}</span>
                        <span className="text-right text-[13px] tabular-nums">{Math.round((s.amount / r.amount) * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function DailyCard({ view }: { view: MonthView }) {
  const W = 720, H = 170, top = 10, bottom = 22;
  const days = view.days;
  const lastDay = view.month === view.today.slice(0, 7) ? Number(view.today.slice(8)) : days.length;
  const sorted = days.slice(0, lastDay).map((d) => d.spent).sort((a, b) => a - b);
  // one huge day (rent) shouldn't flatten the rest: cap the scale at 3x the 90th percentile and mark the bars cut off
  const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 0;
  const cap = Math.max(p90 * 3, view.averagePerDay * 2, 1);
  const max = Math.min(cap, Math.max(1, ...sorted));
  const y = (v: number) => top + (H - top - bottom) * (1 - Math.min(v, max) / max);
  const bw = W / days.length;
  const avg = view.averagePerDay;
  const cut = days.filter((d) => d.spent > max);
  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-semibold">Daily spending</h2>
        <p className="text-sm text-muted-foreground">Average {formatMoney(avg, view.currency, { whole: true })} a day{cut.length ? ` · ${cut.map((d) => `${formatDayMonth(d.date)}: ${formatMoney(d.spent, view.currency, { whole: true })}`).join(", ")} cut off` : ""}</p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={`Spending each day of ${formatMonth(view.month)}`}>
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="stroke-border" />
        {days.map((d, i) => {
          const future = i >= lastDay;
          const h = future ? 2 : Math.max(d.spent ? 2 : 0, y(0) - y(d.spent));
          return (
            <rect key={d.date} x={i * bw + bw * 0.15} width={bw * 0.7} y={y(0) - h} height={h} rx={3} className={future ? "fill-muted" : d.spent > max ? "fill-primary dark:fill-success" : "fill-primary opacity-80 dark:fill-success"}>
              <title>{`${formatShortDate(d.date)}: ${formatMoney(d.spent, view.currency)}`}</title>
            </rect>
          );
        })}
        {avg > 0 && <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} strokeDasharray="5 4" strokeWidth={1.5} className="stroke-muted-foreground" />}
        {[0, 14, days.length - 1].map((i) => (
          <text key={i} x={i * bw + bw / 2} y={H - 4} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} fontSize="11" className="fill-muted-foreground">
            {i === 0 ? `1 ${formatMonthShort(view.month)}` : String(i + 1)}
          </text>
        ))}
      </svg>
    </Card>
  );
}

const ENTRIES_PAGE = 40;

function EntriesCard({ view, meta, index, onOpen }: { view: MonthView; meta: MoneyMeta; index: ReturnType<typeof categoryIndex>; onOpen: (t: EntryDialogTarget) => void }) {
  const [filter, setFilter] = React.useState<Filter>("All");
  const [cat, setCat] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [shown, setShown] = React.useState(ENTRIES_PAGE);
  const q = query.trim().toLowerCase();
  // a new month or filter starts from the top again
  React.useEffect(() => setShown(ENTRIES_PAGE), [view.month, filter, cat, q]);
  const list = view.entries.filter((e) => {
    if (filter === "Expenses" && e.kind !== "Expense") return false;
    if (filter === "Income" && e.kind !== "Income") return false;
    if (cat && e.category !== cat && e.subcategory !== cat) return false;
    if (q && !(e.note ?? "").toLowerCase().includes(q) && !categoryLabel(index, e.category, e.subcategory).toLowerCase().includes(q)) return false;
    return true;
  });
  const groups: [string, MoneyEntry[]][] = [];
  for (const e of list.slice(0, shown)) {
    const last = groups.at(-1);
    if (last && last[0] === e.date) last[1].push(e);
    else groups.push([e.date, [e]]);
  }
  const used = new Set(view.entries.flatMap((e) => [e.category, e.subcategory].filter(Boolean) as string[]));
  const options = meta.categories.filter((c) => used.has(c.key));

  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-semibold">Entries</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Show entries" className="flex gap-1.5">
            {(["All", "Expenses", "Income"] as Filter[]).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} className={cn("min-h-9 rounded-full border px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", filter === f ? "border-primary bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>{f}</button>
            ))}
          </div>
          <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 rounded-full border border-input bg-card px-3 text-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">Any category</option>
            {options.map((c) => (
              <optgroup key={c.key} label={c.name}>
                <option value={c.key}>All {c.name}</option>
                {c.subcategories.filter((s) => used.has(s.key)).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
          <label className="flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
            <Search className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            <input aria-label="Search notes" placeholder="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} className="w-28 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
        </div>
      </div>
      {groups.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">No entries match.</p>
      ) : (
        groups.map(([date, items]) => (
          <section key={date} aria-label={formatShortDate(date)}>
            <h3 className="mb-1 mt-5 text-[13px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{date === view.today ? "Today" : formatShortDate(date)}</h3>
            <ul>
              {items.map((e) => {
                const info = index.get(e.category);
                const label = categoryLabel(index, e.category, e.subcategory);
                return (
                  <li key={e.id} className="border-b last:border-0">
                    <button type="button" onClick={() => onOpen({ mode: "entry", entry: e })} className="flex w-full items-center gap-3.5 py-2.5 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <CategoryBadge icon={info?.category.icon ?? "circle-dot"} color={info?.category.color ?? "slate"} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{e.note || label}</span>
                        <span className="flex items-center gap-1 truncate text-sm text-muted-foreground">
                          {e.note ? label : null}
                          {e.paidWith && `${e.note ? " · " : ""}${PAID_WITH_LABEL[e.paidWith]}`}
                          {e.repeatId && <Repeat className="ml-1 h-3 w-3 shrink-0" aria-label="Repeating" />}
                        </span>
                      </span>
                      <span className={cn("whitespace-nowrap text-[15px] font-semibold tabular-nums", e.kind === "Income" && "text-success")}>
                        {e.kind === "Income" ? "+" : "−"}{formatMoney(e.amount, view.currency)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + ENTRIES_PAGE)} className="mt-4 min-h-10 w-full rounded-full border text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Show {Math.min(ENTRIES_PAGE, list.length - shown)} more of {list.length - shown}
        </button>
      )}
    </Card>
  );
}

function BudgetRow({ b, name, currency }: { b: BudgetStatus; name: string; currency: string }) {
  const left = b.amount - b.spent;
  return (
    <li className="border-b py-3 last:border-0">
      <p className={cn("text-[15px]", b.category === OVERALL && "font-semibold")}>{name}</p>
      <p className="text-[13px] text-muted-foreground">
        {formatMoney(b.spent, currency, { whole: true })} of {formatMoney(b.amount, currency, { whole: true })} · {left >= 0 ? `${formatMoney(left, currency, { whole: true })} left` : `${formatMoney(-left, currency, { whole: true })} over`}
      </p>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${name} budget`} aria-valuenow={Math.min(100, b.percent)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full", b.level === "over" ? "bg-red-600 dark:bg-red-400" : b.level === "warn" ? "bg-amber-500" : "bg-primary dark:bg-success")} style={{ width: `${Math.min(100, b.percent)}%` }} />
      </div>
    </li>
  );
}

function BudgetsCard({ view, meta, index, onEdit }: { view: MonthView; meta: MoneyMeta; index: ReturnType<typeof categoryIndex>; onEdit: () => void }) {
  return (
    <Card className="px-5 py-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Budgets</h2>
        <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={onEdit}>{view.budgets.length ? "Edit" : "Set up"}</Button>
      </div>
      {view.budgets.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Set a monthly budget, overall or for a category, to see how much is left.</p>
      ) : (
        <>
          <ul>{view.budgets.map((b) => <BudgetRow key={b.category} b={b} currency={meta.currency} name={b.category === OVERALL ? "Overall" : (index.get(b.category)?.name ?? "Other")} />)}</ul>
          {view.pace && <p className="mt-2 text-sm text-muted-foreground">{formatMoney(view.pace.left, meta.currency, { whole: true })} left for {view.pace.daysLeft} day{view.pace.daysLeft === 1 ? "" : "s"}, about {formatMoney(view.pace.perDay, meta.currency, { whole: true })} a day.</p>}
        </>
      )}
    </Card>
  );
}

function ComingUpCard({ view, meta, index, onOpen }: { view: MonthView; meta: MoneyMeta; index: ReturnType<typeof categoryIndex>; onOpen: (t: EntryDialogTarget) => void }) {
  return (
    <Card className="px-5 py-5">
      <h2 className="text-lg font-semibold">Coming up</h2>
      <p className="text-sm text-muted-foreground">Repeating entries in the next 30 days. Loop adds each on its day.</p>
      {view.comingUp.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing repeating yet. Turn on Repeat when you add rent, salary or a subscription.</p>
      ) : (
        <ul className="mt-2">
          {view.comingUp.map((c) => {
            const repeat = meta.repeats.find((r) => r.id === c.repeatId);
            return (
              <li key={`${c.repeatId}-${c.date}`} className="border-b last:border-0">
                <button type="button" disabled={!repeat} onClick={() => repeat && onOpen({ mode: "repeat", repeat })} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{c.note || categoryLabel(index, c.category, c.subcategory)}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{formatShortDate(c.date)} · {c.endsLabel ?? c.repeatLabel}</span>
                  </span>
                  <span className={cn("whitespace-nowrap text-[15px] font-semibold tabular-nums", c.kind === "Income" && "text-success")}>{c.kind === "Income" ? "+" : "−"}{formatMoney(c.amount, view.currency)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function MoneySkeletonBody() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only" role="status">Loading your money…</span>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[108px] rounded-3xl" />)}</div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6"><Skeleton className="h-80 rounded-3xl" /><Skeleton className="h-56 rounded-3xl" /></div>
        <div className="flex flex-col gap-6"><Skeleton className="h-64 rounded-3xl" /><Skeleton className="h-48 rounded-3xl" /></div>
      </div>
    </div>
  );
}
