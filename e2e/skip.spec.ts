import type { Page } from "@playwright/test";
import { checkbox, expect, openToday, ring, test } from "./support/test";

const row = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name });

test.describe("skipping a day", () => {
  test("a skipped habit isn't expected today and keeps its streak", async ({ signedIn: page }) => {
    await openToday(page);
    // "Write a journal entry" is not done today and has a 12 day streak
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
    await page.getByRole("button", { name: "Skip Write a journal entry for this day" }).click();
    await expect(row(page, "Write a journal entry")).toContainText("Skipped");
    await expect(row(page, "Write a journal entry")).toContainText("12 day streak");
    await expect(ring(page)).toHaveAccessibleName("5 of 6 habits done");

    await page.reload();
    await expect(row(page, "Write a journal entry")).toContainText("Skipped");
    await page.getByRole("button", { name: "Undo skip for Write a journal entry" }).click();
    await expect(row(page, "Write a journal entry")).not.toContainText("Skipped");
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
  });

  test("doing a skipped habit anyway replaces the skip", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Skip Write a journal entry for this day" }).click();
    await expect(row(page, "Write a journal entry")).toContainText("Skipped");
    await checkbox(page, "Write a journal entry").click();
    await expect(row(page, "Write a journal entry")).not.toContainText("Skipped");
    await expect(row(page, "Write a journal entry")).toContainText("13 day streak");
  });

  test("a done habit has no skip button", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByRole("button", { name: "Skip Wake up at 6:30 for this day" })).toHaveCount(0);
  });
});

/** Take a break from the page shown, leaving the habits in `keep` going. */
async function takeBreak(page: Page, from: string, to: string, keep: string[] = []) {
  await page.getByRole("button", { name: "Take a break" }).click();
  const dialog = page.getByRole("dialog", { name: "Take a break" });
  await dialog.getByLabel("First day").fill(from);
  await dialog.getByLabel("Last day").fill(to);
  if (keep.length) await dialog.getByRole("radio", { name: "Let me choose" }).click();
  for (const name of keep) await dialog.getByRole("listitem").filter({ hasText: name }).click();
  await dialog.getByRole("button", { name: "Start break" }).click();
}

const paused = (page: Page) => page.getByRole("region", { name: "Paused" });
const breakCard = (page: Page) => page.getByRole("region", { name: "On a break" });

test.describe("taking a break", () => {
  test("a break pauses every habit, and ending it on Today brings them back", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await takeBreak(page, "2026-11-20", "2026-11-28");
    const breaks = page.getByRole("list", { name: "Breaks" });
    await expect(breaks).toContainText("20 – 28 Nov");
    await expect(breaks).toContainText("On a break");
    await expect(breaks).toContainText("All habits");

    await page.goto("/");
    await expect(breakCard(page)).toContainText("On a break until Sat 28 Nov");
    const journal = paused(page).getByRole("listitem").filter({ hasText: "Write a journal entry" });
    await expect(journal).toContainText("9:00 PM");
    await expect(journal).not.toContainText("Skipped");
    // a break is not a skip: there is none to undo
    await expect(page.getByRole("button", { name: /^(Undo skip|Skip) / })).toHaveCount(0);
    await expect(paused(page)).toContainText("3 times a week");

    await breakCard(page).getByRole("button", { name: "End break" }).click();
    await expect(breakCard(page)).toHaveCount(0);
    await expect(paused(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Skip Write a journal entry for this day" })).toBeVisible();
  });

  test("a paused habit can still be ticked, and stays in its place", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await takeBreak(page, "2026-11-22", "2026-11-28");
    await expect(page.getByRole("list", { name: "Breaks" })).toBeVisible();
    await openToday(page);
    await checkbox(page, "Write a journal entry").click();
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    const journal = paused(page).getByRole("listitem").filter({ hasText: "Write a journal entry" });
    await expect(journal).toContainText("13 day streak");
    await checkbox(page, "Write a journal entry").click();
    await expect(journal).toContainText("12 day streak");
  });

  test("some habits can keep going, and that can be changed later", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await takeBreak(page, "2026-11-22", "2026-11-28", ["Write a journal entry"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await openToday(page);
    await expect(paused(page)).toContainText("Read 20 pages");
    await expect(paused(page)).not.toContainText("Write a journal entry");
    await expect(page.getByRole("region", { name: "Evening" })).toContainText("Write a journal entry");

    await breakCard(page).getByRole("button", { name: "Change" }).click();
    const dialog = page.getByRole("dialog", { name: "Change break" });
    await expect(dialog.getByRole("listitem").filter({ hasText: "Keeps going" })).toHaveText(/Write a journal entry/);
    await dialog.getByRole("listitem").filter({ hasText: "Write a journal entry" }).click();
    await dialog.getByRole("listitem").filter({ hasText: "Read 20 pages" }).click();
    await dialog.getByLabel("Last day").fill("2026-11-24");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(breakCard(page)).toContainText("On a break until Tue 24 Nov");
    await expect(paused(page)).toContainText("Write a journal entry");
    await expect(paused(page)).not.toContainText("Read 20 pages");

    await page.goto("/settings");
    await expect(page.getByRole("list", { name: "Breaks" })).toContainText(/\d of \d+ habits/);
  });

  test("break days have their own colour in a habit's history", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await takeBreak(page, "2026-11-22", "2026-11-28");
    await expect(page.getByRole("list", { name: "Breaks" })).toBeVisible();
    const { habits } = await page.evaluate(async () => (await fetch("/api/v1/habits", { credentials: "include" })).json());
    await page.goto(`/habits/${habits.find((h: { name: string }) => h.name === "Write a journal entry").id}`);
    const today = page.getByRole("listitem", { name: /22 November/ });
    await expect(today).toHaveAttribute("data-status", "break");
    await expect(today).toHaveAccessibleName(/on a break/);
    await expect(page.getByRole("list", { name: "Legend" })).toContainText("On a break");
    await page.getByRole("radio", { name: "Year" }).click();
    await expect(page.locator('[data-status="break"]')).toHaveCount(1);
  });

  test("breaks can't overlap, end before they start or pause nothing", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await takeBreak(page, "2026-11-22", "2026-11-28");
    await expect(page.getByRole("list", { name: "Breaks" })).toBeVisible();

    await page.getByRole("button", { name: "Take a break" }).click();
    const dialog = page.getByRole("dialog", { name: "Take a break" });
    await expect(dialog.getByLabel("First day")).toHaveValue("2026-11-29"); // the first day that is free
    const start = dialog.getByRole("button", { name: "Start break" });
    await dialog.getByLabel("First day").fill("2026-11-26");
    await start.click();
    await expect(dialog.getByRole("alert")).toContainText("This overlaps your break from 22 Nov to 28 Nov");
    await dialog.getByLabel("First day").fill("2026-12-20");
    await start.click();
    await expect(dialog.getByRole("alert")).toHaveText("The last day must be on or after the first day");
    await dialog.getByRole("radio", { name: "Let me choose" }).click();
    for (const box of await dialog.getByRole("listitem").all()) await box.click();
    await start.click();
    await expect(dialog.getByRole("alert")).toHaveText("Pick at least one habit to pause.");
  });
});
