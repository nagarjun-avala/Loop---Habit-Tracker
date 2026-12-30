import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, ring, test } from "./support/test";

// Automated accessibility scan (WCAG 2 A and AA rules). It can't prove a page is accessible, but it reliably catches the
// common failures: low contrast, unlabeled buttons and inputs, bad heading order, missing landmarks.
const SIGNED_IN = [
  { name: "Today", path: "/", ready: (p: Page) => ring(p) },
  { name: "Habits", path: "/habits", ready: (p: Page) => p.getByText("8 habits") },
  { name: "Analytics", path: "/analytics", ready: (p: Page) => p.getByRole("heading", { name: "By habit" }) },
  { name: "Habit history", path: "/habits/h5", ready: (p: Page) => p.getByRole("heading", { name: "History" }) },
  { name: "Settings", path: "/settings", ready: (p: Page) => p.getByRole("heading", { name: "Daily reminder" }) },
];

/** The app fades its content in; measuring contrast halfway through the fade gives false alarms. */
async function fullyShown(page: Page) {
  await expect(page.getByRole("main")).toHaveCSS("opacity", "1");
}

async function scan(page: Page) {
  // (the axe package bundles its own Playwright types, which differ slightly from ours; the object is the same)
  const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).withTags(["wcag2a", "wcag2aa"]).exclude("nextjs-portal").analyze();
  return results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.help} [${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}]`);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    for (const p of SIGNED_IN) {
      test(`${p.name} has no serious accessibility problems`, async ({ signedIn: page }) => {
        await page.goto(p.path);
        await expect(p.ready(page)).toBeVisible();
        await fullyShown(page);
        expect(await scan(page)).toEqual([]);
      });
    }

    for (const p of [{ name: "The landing page", path: "/" }, { name: "Log in", path: "/login" }, { name: "Sign up", path: "/register" }, { name: "Forgot password", path: "/forgot-password" }]) {
      test(`${p.name} has no serious accessibility problems`, async ({ page }) => {
        await page.goto(p.path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await scan(page)).toEqual([]);
      });
    }

    test("the Add habit dialog has no serious accessibility problems", async ({ signedIn: page }) => {
      await page.goto("/");
      await expect(ring(page)).toBeVisible();
      await page.getByRole("button", { name: "Add habit" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("radio", { name: "Some days" }).click();
      await expect(dialog).toHaveCSS("opacity", "1"); // finished animating in
      expect(await scan(page)).toEqual([]);
      await dialog.getByRole("switch", { name: "Set a time" }).click(); // the no-time version of the form
      expect(await scan(page)).toEqual([]);
    });

    test("a break has no serious accessibility problems: Today, the dialog, Settings and history", async ({ signedIn: page }) => {
      await page.context().request.post("http://localhost:3000/api/v1/me/pauses", { data: { from: "2026-11-20", to: "2026-11-28", keepGoing: ["h1"] } });
      await page.goto("/");
      await expect(page.getByRole("region", { name: "On a break" })).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await page.getByRole("button", { name: "Change", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
      await expect(page.getByText("Keeps going")).toBeVisible();
      expect(await scan(page)).toEqual([]);
      for (const [path, ready] of [["/settings", "20 – 28 Nov"], ["/habits/h5", "On a break"]] as const) {
        await page.goto(path);
        await expect(page.getByText(ready).first()).toBeVisible();
        await fullyShown(page);
        expect(await scan(page), path).toEqual([]);
      }
    });

    test("shared habits have no serious accessibility problems: Today, history, Settings, the dialog and an invite", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/shared-seed", { data: {} });
      for (const [path, ready] of [["/", "Ravi has done it"], ["/habits/h1", "With Ravi"], ["/settings", "With Ravi since 8 Nov 2026"], ["/join?token=good-token-0123456789abcdef", "Join Kiran"]] as const) {
        await page.goto(path);
        await expect(page.getByText(ready)).toBeVisible();
        if (!path.startsWith("/join")) await fullyShown(page);
        expect(await scan(page), path).toEqual([]);
      }
      await page.goto("/habits");
      await page.getByRole("button", { name: "Share Read 20 pages with a friend" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toHaveCSS("opacity", "1");
      expect(await scan(page)).toEqual([]);
      await dialog.getByRole("button", { name: "Make a new link" }).click();
      await expect(dialog.getByRole("button", { name: "Done" })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("the weekly review and its cards on Today have no serious accessibility problems", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/review-seed", { data: { focus: "Read before bed" } });
      await page.goto("/");
      await expect(page.getByRole("region", { name: "Your week" })).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await page.goto("/review");
      await expect(page.getByRole("list", { name: "Where it went" })).toBeVisible();
      await page.getByLabel("One focus for this week").fill("Meditate");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("Saved.")).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await page.goto("/");
      await expect(page.getByRole("region", { name: "This week’s focus" })).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
    });

    test("the mood card, its dialog and Analytics with moods have no serious accessibility problems", async ({ signedIn: page, request }) => {
      for (const seed of ["habits-seed", "sleep-seed", "mood-seed"]) await request.post(`http://localhost:4000/__test/${seed}`);
      await page.goto("/analytics?tab=mood");
      await expect(page.getByRole("list", { name: "Habits linked with your mood" })).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await page.goto("/?tab=mood");
      await page.getByTestId("mood-card").getByRole("button", { name: "Good" }).click();
      await page.getByRole("button", { name: "Add what it’s about" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Family" }).click();
      await expect(dialog).toHaveCSS("opacity", "1");
      expect(await scan(page)).toEqual([]);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toHaveCount(0);
      expect(await scan(page)).toEqual([]);
    });

    test("the period card, its dialogs and Analytics with periods have no serious accessibility problems", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/period-seed", { data: {} });
      await page.goto("/analytics?tab=period");
      await expect(page.getByRole("region", { name: "What you noted" })).toBeVisible();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await page.goto("/?tab=period");
      const card = page.getByTestId("period-card");
      await card.getByRole("button", { name: "My period started" }).click();
      await card.getByRole("button", { name: "Medium", exact: true }).click();
      await card.getByRole("button", { name: "Cramps" }).click();
      await fullyShown(page);
      expect(await scan(page)).toEqual([]);
      await card.getByRole("button", { name: "My period ended" }).click();
      await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
      expect(await scan(page)).toEqual([]);
    });
  });
}
