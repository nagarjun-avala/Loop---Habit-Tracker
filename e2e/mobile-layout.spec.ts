import type { Page } from "@playwright/test";
import { expect, openToday, ring, test } from "./support/test";

/** A box measured only once it has stopped moving (dialogs scale in when they open). */
async function settled(target: ReturnType<Page["locator"]>) {
  let last = JSON.stringify(await target.boundingBox());
  for (let i = 0; i < 20; i++) {
    await target.page().waitForTimeout(80);
    const now = JSON.stringify(await target.boundingBox());
    if (now === last) break;
    last = now;
  }
  return JSON.parse(last) as { x: number; y: number; width: number; height: number };
}

// Layout checks at phone sizes. These exist because of real bugs: the Habits page ran off the right edge, week percentages
// collided, habit names wrapped onto three lines, and option labels broke in two. Run with: npx playwright test --project=phone

const PAGES: { name: string; path: string; ready: (p: Page) => ReturnType<Page["locator"]> }[] = [
  { name: "Today", path: "/", ready: (p) => ring(p) },
  { name: "Habits", path: "/habits", ready: (p) => p.getByText("8 habits") },
  { name: "Analytics", path: "/analytics", ready: (p) => p.getByRole("heading", { name: "By habit" }) },
  { name: "Habit history", path: "/habits/h5", ready: (p) => p.getByRole("heading", { name: "History" }) },
  { name: "Settings", path: "/settings", ready: (p) => p.getByRole("heading", { name: "Daily reminder" }) },
];

const sidewaysOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [320, 360, 390]) {
  test.describe(`${width}px wide`, () => {
    test.use({ viewport: { width, height: 740 } });

    for (const scheme of ["light", "dark"] as const) {
      for (const p of PAGES) {
        test(`${p.name} fits the screen (${scheme})`, async ({ signedIn: page }) => {
          await page.emulateMedia({ colorScheme: scheme });
          await page.goto(p.path);
          await expect(p.ready(page)).toBeVisible();
          expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
        });
      }
    }

    test("the landing page fits the screen in every language", async ({ page }) => {
      await page.goto("/");
      for (const [code, name] of [["en", "English"], ["hi", "हिन्दी"], ["te", "తెలుగు"]] as const) {
        await page.getByRole("button", { name, exact: true }).click();
        await expect(page.locator("html")).toHaveAttribute("lang", code);
        // the page clips what sticks out, so look at the boxes rather than at sideways scrolling
        const outside = await page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, p, li, dd, a, button, figure, section")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 0.5 || b.left < -0.5); }).map((e) => e.textContent!.slice(0, 40)));
        expect(outside, code).toEqual([]);
      }
    });

    test("a break fits the screen in every language: Today, the dialog, Habits and Settings", async ({ signedIn: page }) => {
      const { request } = page.context();
      await request.post("http://localhost:3000/api/v1/me/pauses", { data: { from: "2026-11-20", to: "2026-11-28", keepGoing: ["h1"] } });
      for (const language of ["en", "hi", "te"]) {
        await request.patch("http://localhost:3000/api/v1/me", { data: { language } });
        await page.goto("/");
        const card = page.locator("section.bg-pause");
        await expect(card).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        expect(await sidewaysOverflow(page), `Today, ${language}`).toBeLessThanOrEqual(0);
        await card.getByRole("button").first().click();
        const dialog = page.getByRole("dialog");
        await settled(dialog);
        expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth), `dialog, ${language}`).toBeLessThanOrEqual(0);
        for (const path of ["/habits", "/settings"]) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          if (path === "/settings") await expect(page.locator(".bg-pause")).toBeVisible();
          expect(await sidewaysOverflow(page), `${path}, ${language}`).toBeLessThanOrEqual(0);
        }
      }
    });

    test("a count habit with a big goal fits the screen, and its amount can be typed", async ({ signedIn: page }) => {
      await page.goto("/habits");
      await page.getByRole("button", { name: "Add habit" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Habit name").fill("Evening walk");
      await dialog.getByRole("radio", { name: "Count" }).click();
      await dialog.getByLabel("Daily goal").fill("10000");
      await dialog.getByLabel("Unit (optional)").fill("steps");
      await dialog.getByRole("button", { name: "Add habit" }).click();
      await expect(dialog).toBeHidden();
      await page.goto("/");
      const amount = page.getByLabel("Amount for Evening walk");
      const check = page.getByRole("checkbox", { name: /Evening walk/ });
      await amount.fill("10000");
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      expect(await amount.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
      // tapping the check box while still typing saves what was typed and leaves it done
      await check.tap();
      await expect(check).toHaveAttribute("aria-checked", "true");
      await expect(amount).toHaveValue("10000");
      const row = page.getByRole("listitem").filter({ hasText: "Evening walk" });
      const more = (await page.getByRole("button", { name: "One more for Evening walk" }).boundingBox())!;
      const card = (await row.boundingBox())!;
      expect(more.x + more.width).toBeLessThanOrEqual(card.x + card.width);
      // the name keeps its width: one line, not squeezed to nothing by the amount
      const name = row.getByText("Evening walk", { exact: true });
      expect((await name.boundingBox())!.height).toBeLessThan(30);
    });

    test("a timed habit fits the screen, on Today, in the corner and large", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/timed-seed");
      await page.goto("/");
      await page.getByRole("button", { name: "Start Read" }).tap();
      await expect(page.getByRole("button", { name: "Pause Read" })).toBeVisible();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.goto("/tasks");
      const card = page.getByRole("region", { name: "Timer" });
      await expect(card).toBeVisible();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await card.getByRole("button", { name: "Large timer" }).tap();
      const dialog = page.getByRole("dialog", { name: "Read" });
      expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    });

    test("shared habits fit the screen: Today, history, Settings, the dialog and an invite", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/shared-seed", { data: {} });
      for (const [path, ready] of [["/", "Ravi did it"], ["/habits/h1", "With Ravi"], ["/settings", "With Ravi since 8 Nov 2026"], ["/join?token=good-token-0123456789abcdef", "Join Kiran"]] as const) {
        await page.goto(path);
        await expect(page.getByText(ready)).toBeVisible();
        expect(await sidewaysOverflow(page), path).toBeLessThanOrEqual(0);
      }
      await page.goto("/settings");
      await page.getByRole("button", { name: "Share a habit" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Create invite link" }).click();
      await expect(dialog.getByRole("button", { name: "Copy" })).toBeVisible();
      const box = await settled(dialog);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    });

    test("the weekly review and its cards on Today fit the screen", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/review-seed");
      await openToday(page);
      await expect(page.getByRole("region", { name: "Your week" })).toBeVisible();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.goto("/review");
      await expect(page.getByRole("list", { name: "Where it went" })).toBeVisible();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      // nothing in a card is cut off or spills out of it
      const spills = await page.locator("main li, main td, main th[scope=row]").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(spills).toEqual([]);
    });

    test("savings goals fit the screen: the list, a goal and its dialogs", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/money-seed");
      await request.post("http://localhost:4000/__test/goals-seed");
      const fits = async () => {
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
        const spills = await page.locator("main li, main section, [role=dialog]").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
        expect(spills).toEqual([]);
      };
      await page.goto("/money/goals");
      await expect(page.getByRole("list", { name: "Goals" }).getByRole("listitem")).toHaveCount(4);
      await fits();
      const cramped = await page.getByTestId("goal-figures").locator("p").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(cramped).toEqual([]);
      await page.getByRole("button", { name: "Add to New laptop" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await fits();
      await page.keyboard.press("Escape");
      await page.getByRole("link", { name: "New laptop" }).click();
      await expect(page.getByRole("img", { name: /Saved over time/ })).toBeVisible();
      await fits();
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await fits();
      await page.goto("/money");
      // the goals got ₹85,000 in earlier months, with no income logged for it
      await expect(page.getByText("Includes −₹85,000 from earlier months")).toBeVisible();
      await expect(page.getByText("−₹42,270 free")).toBeVisible();
      await fits();
      const next = (await page.getByRole("button", { name: "Next month" }).boundingBox())!;
      expect(next.x + next.width, "the month arrows stay inside the page margin").toBeLessThanOrEqual(width - 19);
    });

    test("Today: the seven days fit side by side and their text fits inside them", async ({ signedIn: page }) => {
      await openToday(page);
      const days = page.locator('ol[aria-label="Week"] button');
      await expect(days).toHaveCount(7);
      const boxes = await days.evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          const percent = e.lastElementChild as HTMLElement;
          return { left: r.left, right: r.right, percentFits: percent.scrollWidth <= percent.clientWidth };
        })
      );
      boxes.forEach((b, i) => {
        expect(b.left, `day ${i + 1} starts on screen`).toBeGreaterThanOrEqual(0);
        expect(b.right, `day ${i + 1} ends on screen`).toBeLessThanOrEqual(width + 0.5);
        expect(b.percentFits, `day ${i + 1}'s percentage fits in its box`).toBe(true);
        if (i < 6) expect(b.right, `day ${i + 1} doesn't touch day ${i + 2}`).toBeLessThanOrEqual(boxes[i + 1]!.left + 0.5);
      });
    });

    test("Today, editing a past day: the header buttons stay on screen", async ({ signedIn: page }) => {
      await openToday(page);
      await page.getByRole("button", { name: /^Fri 20/ }).click();
      await expect(page.getByText("Editing a past day")).toBeVisible();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      for (const name of ["Back to today", "Add habit", "Toggle theme"]) {
        const b = (await page.getByRole("button", { name }).first().boundingBox())!;
        expect(b.x, `"${name}" starts on screen`).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, `"${name}" ends on screen`).toBeLessThanOrEqual(width + 0.5);
      }
    });

    test("Today and Habits: habit names take at most two lines", async ({ signedIn: page }) => {
      for (const path of ["/", "/habits"]) {
        await page.goto(path);
        await expect(page.locator("li p.text-base").first()).toBeVisible();
        const lines = await page.locator("li p.text-base").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))));
        expect(lines.length).toBeGreaterThan(0);
        expect(Math.max(...lines), `${path}: longest name, in lines`).toBeLessThanOrEqual(2);
      }
    });

    test("Today: a streak never breaks across lines", async ({ signedIn: page }) => {
      await openToday(page);
      // an inline element is drawn as one box per piece of text; a break across lines would put the pieces at different heights
      const lineCounts = await page.getByRole("listitem").getByText(/streak/i).locator("visible=true").evaluateAll((els) => els.map((e) => new Set([...e.getClientRects()].map((r) => Math.round(r.top))).size));
      expect(lineCounts.length).toBeGreaterThan(0);
      expect(Math.max(...lineCounts)).toBe(1);
    });

    test("Habits: every row's buttons are on screen", async ({ signedIn: page }) => {
      await page.goto("/habits");
      await expect(page.getByText("8 habits")).toBeVisible();
      const rights = await page.locator('button[aria-label^="Delete "], button[aria-label^="Edit "], button[aria-label^="History for "]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
      expect(rights).toHaveLength(24);
      expect(Math.max(...rights)).toBeLessThanOrEqual(width);
    });

    test("Add habit dialog: choices stay on one line and inside the dialog", async ({ signedIn: page }) => {
      await openToday(page);
      await page.getByRole("button", { name: "Add habit" }).click();
      const dialog = page.getByRole("dialog");
      const frame = await settled(dialog);
      const inside = (b: { x: number; width: number }) => b.x >= frame.x - 0.5 && b.x + b.width <= frame.x + frame.width + 0.5;

      for (const name of ["Morning", "Afternoon", "Evening", "Every day", "Some days", "Per week"]) {
        const b = (await dialog.getByRole("radio", { name }).boundingBox())!;
        expect(b.height, `"${name}" is on one line`).toBeLessThan(48);
        expect(inside(b), `"${name}" is inside the dialog`).toBe(true);
      }
      await dialog.getByRole("radio", { name: "Some days" }).click();
      const chips = await dialog.getByRole("group", { name: "Days of the week" }).getByRole("button").evaluateAll((els) => els.map((e) => ({ x: e.getBoundingClientRect().x, width: e.getBoundingClientRect().width })));
      expect(chips).toHaveLength(7);
      chips.forEach((c, i) => {
        expect(inside(c), `day chip ${i + 1} is inside the dialog`).toBe(true);
        if (i < 6) expect(c.x + c.width, `day chips ${i + 1} and ${i + 2} don't overlap`).toBeLessThanOrEqual(chips[i + 1]!.x + 0.5);
      });
      await dialog.getByRole("radio", { name: "Per week" }).click();
      for (const name of ["Fewer times a week", "More times a week"]) expect(inside((await dialog.getByRole("button", { name }).boundingBox())!)).toBe(true);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });

    test("Add habit dialog without a time: everything stays inside the dialog and the screen", async ({ signedIn: page }) => {
      await openToday(page);
      await page.getByRole("button", { name: "Add habit" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("switch", { name: "Set a time" }).click();
      await dialog.getByRole("radio", { name: "Some days" }).click();
      const frame = await settled(dialog);
      expect(frame.height).toBeLessThanOrEqual(740 * 0.9 + 1); // never taller than the screen allows
      for (const name of ["Set a time"]) {
        const b = (await dialog.getByRole("switch", { name }).boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
        expect(b.x).toBeGreaterThanOrEqual(frame.x - 0.5);
      }
      for (const name of ["Every day", "Some days", "Per week"]) expect((await dialog.getByRole("radio", { name }).boundingBox())!.height, `"${name}" on one line`).toBeLessThan(48);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });

    test("Analytics: the four stat cards sit two by two", async ({ signedIn: page }) => {
      await page.goto("/analytics");
      await expect(page.getByText("Completion rate")).toBeVisible();
      const top = async (label: string) => (await page.getByText(label, { exact: true }).first().boundingBox())!.y;
      expect(Math.abs((await top("Completion rate")) - (await top("Check-ins")))).toBeLessThan(2);
      expect(Math.abs((await top("Perfect days")) - (await top("Best streak")))).toBeLessThan(2);
      expect(await top("Perfect days")).toBeGreaterThan(await top("Completion rate") + 40);
    });

    test("Today and Analytics: every tab fits the screen, and the open one is fully in view", async ({ signedIn: page, request }) => {
      for (const seed of ["water-seed", "money-seed", "tasks-seed", "sleep-seed", "mood-seed", "period-seed"]) await request.post(`http://localhost:4000/__test/${seed}`, { data: {} });
      for (const path of ["/", "/analytics"]) {
        for (const tab of ["mood", "period", "water", "sleep", "money"]) {
          await page.goto(`${path}?tab=${tab}`);
          await expect(page.locator(`#panel-${tab}`)).toBeVisible();
          await page.waitForLoadState("networkidle");
          expect(await sidewaysOverflow(page), `${path} ${tab}`).toBeLessThanOrEqual(0);
          const [row, open] = [(await page.getByRole("tablist").boundingBox())!, (await page.locator(`#tab-${tab}`).boundingBox())!];
          expect(open.x).toBeGreaterThanOrEqual(row.x);
          expect(open.x + open.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
          expect(open.height).toBeGreaterThanOrEqual(44);
        }
      }
    });

    test("tap targets are big enough for a thumb", async ({ signedIn: page }) => {
      await openToday(page);
      const boxes = await page.getByRole("checkbox").evaluateAll((els) => els.map((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
      boxes.forEach((b) => {
        expect(b.w).toBeGreaterThanOrEqual(44);
        expect(b.h).toBeGreaterThanOrEqual(44);
      });
      const nav = await page.getByRole("navigation", { name: "Main" }).last().getByRole("link").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      expect(Math.min(...nav)).toBeGreaterThanOrEqual(44);
    });
  });
}

// The time zone banner's message was squeezed to one word per line beside its buttons; the buttons now wrap below it.
for (const width of [320, 390]) {
  test.describe(`time zone banner at ${width}px`, () => {
    // short place names ("UTC", "Keep Kolkata") left room for both buttons beside the message
    test.use({ viewport: { width, height: 740 }, timezoneId: "UTC" });

    test("its message keeps a readable width", async ({ signedIn: page }) => {
      await openToday(page);
      const banner = page.getByRole("region", { name: "Time zone" });
      const message = await settled(banner.locator("p"));
      expect(message.width).toBeGreaterThanOrEqual(200);
      expect(message.height).toBeLessThanOrEqual(5 * 24);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });
  });
}

// Hindi and Telugu words are often longer than the English ones.
for (const language of ["hi", "te"] as const) {
  for (const width of [320, 390]) {
    test.describe(`${language} at ${width}px`, () => {
      test.use({ viewport: { width, height: 740 } });

      test("every page and the longest form fit the screen", async ({ signedIn: page, request }) => {
        for (const seed of ["water-seed", "money-seed", "goals-seed", "tasks-seed", "sleep-seed", "mood-seed", "review-seed", "shared-seed", "break-seed", "period-seed"]) await request.post(`http://localhost:4000/__test/${seed}`, { data: {} });
        await page.context().request.patch("http://localhost:3000/api/v1/me", { data: { language } });
        for (const path of ["/", "/tasks", "/money", "/money/goals", "/analytics", "/?tab=period", "/analytics?tab=period", "/habits/h1", "/review", "/settings", "/habits"]) {
          await page.goto(path);
          await expect(page.locator("html")).toHaveAttribute("lang", language);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await page.waitForLoadState("networkidle");
          expect(await sidewaysOverflow(page), path).toBeLessThanOrEqual(0);
        }
        await page.getByRole("main").getByRole("button").filter({ hasText: language === "hi" ? "जोड़ें" : "జోడించండి" }).first().click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("radio").filter({ hasText: language === "hi" ? "कस्टम" : "కస్టమ్" }).click();
        expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
      });
    });
  }
}
