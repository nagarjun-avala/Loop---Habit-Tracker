"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface TabItem<T extends string = string> {
  id: T;
  /** In English, marked with msg(): the tabs show it in the app's language. */
  label: string;
  /** Things waiting on the tab, shown as a small number. `text` is what a screen reader says. Left out at 0. */
  count?: { n: number; text: string };
}

/**
 * The open tab, kept in the address (?tab=water) so a refresh, a link and the back button all come back to it.
 * The first tab is the plain address, and also what an unknown or hidden tab falls back to. The page needs a <Suspense> around it.
 */
export function useTab<T extends string>(tabs: readonly TabItem<T>[]) {
  const pathname = usePathname();
  const wanted = useSearchParams().get("tab");
  const active = (tabs.find((t) => t.id === wanted) ?? tabs[0]!).id;
  const first = tabs[0]!.id;
  const select = React.useCallback(
    (id: T) => window.history.replaceState(null, "", id === first ? pathname : `${pathname}?tab=${id}`),
    [first, pathname]
  );
  return [active, select] as const;
}

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly TabItem<T>[];
  active: T;
  onSelect: (id: T) => void;
}

/** The row of tabs for the sections of a page. Arrow keys, Home and End move between them. When they don't fit, the row scrolls. */
export function Tabs<T extends string>({ label, tabs, active, onSelect }: TabsProps<T>) {
  const list = React.useRef<HTMLDivElement>(null);

  // Keep the open tab in view when the row is wider than the screen, without moving the page itself. The row is measured again when its
  // size or a tab's changes: it has none while the page is still loading, a phone is turned, or a count arrives.
  React.useEffect(() => {
    const row = list.current;
    if (!row) return;
    const show = () => {
      const tab = row.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!tab) return;
      if (tab.offsetLeft < row.scrollLeft) row.scrollLeft = tab.offsetLeft - 4;
      else if (tab.offsetLeft + tab.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = tab.offsetLeft + tab.offsetWidth - row.clientWidth + 4;
    };
    show();
    const ro = new ResizeObserver(show);
    ro.observe(row);
    for (const tab of row.children) ro.observe(tab);
    return () => ro.disconnect();
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === active);
    const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onSelect(tabs[to]!.id);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
  };

  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="relative flex overflow-x-auto rounded-xl bg-muted p-1 sm:gap-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`tab-${t.id}`}
          aria-label={t.count?.n ? `${tr(t.label)}, ${t.count.text}` : undefined}
          aria-selected={active === t.id}
          aria-controls={`panel-${t.id}`}
          tabIndex={active === t.id ? 0 : -1}
          onClick={() => onSelect(t.id)}
          className={cn(
            "min-h-11 flex-auto whitespace-nowrap rounded-lg px-1.5 text-sm font-medium max-[379px]:px-1 max-[379px]:text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4 md:min-h-10 md:text-[15px]",
            active === t.id ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tr(t.label)}
          {!!t.count?.n && (
            <span className="ml-1 inline-block min-w-[18px] rounded-full bg-primary px-1 text-center text-[11px] font-semibold leading-[18px] text-primary-foreground sm:ml-1.5">
              {t.count.n > 99 ? "99+" : t.count.n}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** One tab's content. It loads when first opened, then stays, so going back and forth keeps the range picked and doesn't load again. */
export function TabPanel({ id, active, className, children }: { id: string; active: string; className?: string; children: React.ReactNode }) {
  const open = id === active;
  const [opened, setOpened] = React.useState(open);
  if (open && !opened) setOpened(true);
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className={cn(open ? "flex min-w-0 flex-col gap-6" : "hidden", className)}>
      {opened && children}
    </div>
  );
}
