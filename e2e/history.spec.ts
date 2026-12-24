import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";

// The demo "today" is Sunday 22 November 2026. "Read 20 pages" is daily, made 1 January, done the last 33 days (from 21 October).
const stat = (page: Page, label: string) => page.getByText(label, { exact: true }).locator("..");
const day = (page: Page, label: RegExp) => page.getByRole("listitem", { name: label });

async function openHistory(page: Page, habit: string) {
  await page.goto("/analytics");
  // the Habits card can list the habit too, once it has loaded; both links open its page
  await page.getByRole("link", { name: habit }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: habit })).toBeVisible();
}

test.describe("a habit's history page", () => {
  test("opens from Analytics with its streaks, rates and this month", async ({ signedIn: page }) => {
    await openHistory(page, "Read 20 pages");
    await expect(page).toHaveURL(/\/habits\/h5$/);
    await expect(stat(page, "Current streak")).toContainText("33 days");
    await expect(stat(page, "Best streak ever")).toContainText("33 days");
    await expect(stat(page, "Best streak ever")).toContainText("21 Oct 2026 – 22 Nov 2026");
    await expect(page.getByText("November 2026")).toBeVisible();
    await expect(day(page, /Sunday,? 22 November: done/)).toHaveAttribute("data-status", "done");
    await expect(page.getByText("22 of 22 days done")).toBeVisible();

    await page.getByRole("button", { name: "Previous month" }).click();
    await expect(page.getByText("October 2026")).toBeVisible();
    await expect(day(page, /Tuesday,? 20 October: missed/)).toHaveAttribute("data-status", "missed");
    await expect(page.getByText("11 of 31 days done")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next month" })).toBeEnabled();
  });

  test("can't go past this month", async ({ signedIn: page }) => {
    await openHistory(page, "Read 20 pages");
    await expect(page.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  test("the year view shows every month, and a month opens in the month view", async ({ signedIn: page }) => {
    await openHistory(page, "Read 20 pages");
    await page.getByRole("radio", { name: "Year" }).click();
    await expect(page.getByRole("button", { name: /^(January|February|March|April|May|June|July|August|September|October|November|December) 2026:/ })).toHaveCount(12);
    await expect(page.getByRole("button", { name: /^November 2026: 100%/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^December 2026: nothing expected/ })).toBeVisible();
    await page.getByRole("button", { name: /^October 2026:/ }).click();
    await expect(page.getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("October 2026")).toBeVisible();
  });

  test("breaking a streak keeps the best one, and the page updates", async ({ signedIn: page }) => {
    // water: done the last 15 days, 8 - 22 November
    await openHistory(page, "Drink 2 glasses of water");
    await expect(stat(page, "Best streak ever")).toContainText("15 days");

    await page.getByRole("button", { name: "Edit days" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /Friday,? 20 November: done/ }).click();
    await expect(dialog.getByRole("button", { name: /Friday,? 20 November: not done/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(stat(page, "Current streak")).toContainText("2 days");
    await expect(stat(page, "Best streak ever")).toContainText("12 days");
    await expect(stat(page, "Best streak ever")).toContainText("8 Nov 2026 – 19 Nov 2026");
    await expect(day(page, /Friday,? 20 November: missed/)).toBeVisible();
  });

  test("a skipped day is shown as skipped and doesn't break the streak", async ({ signedIn: page }) => {
    await page.goto("/");
    // skip a day that was done: unticks it, but the streak carries over it
    const res = await page.evaluate(async () => (await fetch("/api/v1/habits/h5/skips/2026-11-18", { method: "PUT" })).status);
    expect(res).toBe(200);
    await page.goto("/habits/h5");
    await expect(day(page, /Wednesday,? 18 November: skipped/)).toBeVisible();
    await expect(stat(page, "Current streak")).toContainText("32 days");
    await expect(stat(page, "Best streak ever")).toContainText("32 days");
  });

  test("a weekly habit counts its streaks in weeks", async ({ signedIn: page }) => {
    await openHistory(page, "20-minute workout");
    await expect(stat(page, "Current streak")).toContainText(/weeks?/);
    await expect(page.getByText("3 times a week", { exact: false }).first()).toBeVisible();
  });

  test("a habit that doesn't exist shows an error", async ({ signedIn: page }) => {
    await page.goto("/habits/nope");
    await expect(page.getByRole("alert").filter({ hasText: "Couldn’t load this habit’s history" })).toBeVisible();
  });
});
