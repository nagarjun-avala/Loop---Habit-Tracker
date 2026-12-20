import type { Page } from "@playwright/test";
import { expect, openToday, ring, test } from "./support/test";

// The stand-in API's today is Sunday 22 November 2026.
const MOCK = "http://localhost:4000";
const breaking = (page: Page) => page.getByRole("region", { name: "Breaking" });

async function seed(page: Page) {
  await page.request.post(`${MOCK}/__test/break-seed`);
}

test.describe("habits to break", () => {
  test("a habit to break is added with a clean since date and counts as clean", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Break a habit" }).click();
    // no time, goal, schedule or reminders for a habit to break
    await expect(dialog.getByRole("switch", { name: "Set a time" })).toHaveCount(0);
    await expect(dialog.getByText("How often")).toHaveCount(0);
    await dialog.getByLabel("Habit name").fill("No phone in bed");
    await dialog.getByLabel("Clean since").fill("2026-11-12");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();

    const row = breaking(page).getByRole("listitem").filter({ hasText: "No phone in bed" });
    await expect(row.getByText("Clean today")).toBeVisible();
    await expect(row.getByText("11 days clean").first()).toBeAttached();
    await expect(ring(page)).toHaveAccessibleName("6 of 8 habits done");
  });

  test("clean since can't be in the future", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Break a habit" }).click();
    await dialog.getByLabel("Habit name").fill("No soda");
    await dialog.getByLabel("Clean since").fill("2026-11-30");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Clean since can't be in the future.");
  });

  test("logging a slip with a note resets the run, and Undo brings it back", async ({ signedIn: page }) => {
    await seed(page);
    await openToday(page);
    const row = breaking(page).getByRole("listitem").filter({ hasText: "No phone in bed" });
    await expect(row.getByText("19 days clean").first()).toBeAttached();
    await row.getByRole("button", { name: "I slipped on No phone in bed" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Slipped on “No phone in bed”?" })).toBeVisible();
    await dialog.getByLabel(/What happened/).fill("Scrolled at 1 AM");
    await dialog.getByRole("button", { name: "Log slip" }).click();
    await expect(dialog).toBeHidden();
    await expect(row.getByText("Slipped today")).toBeVisible();
    await expect(row.getByText("Scrolled at 1 AM")).toBeVisible();
    await expect(row.getByText("0 days clean").first()).toBeAttached();

    await page.reload();
    await expect(row.getByText("Slipped today")).toBeVisible();
    await row.getByRole("button", { name: "Undo slip on No phone in bed" }).click();
    await expect(row.getByText("Clean today")).toBeVisible();
    await expect(row.getByText("19 days clean").first()).toBeAttached();
  });

  test("habits to break have their own card on Habits, and edit shows clean since", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/habits");
    const list = page.getByRole("list", { name: "Habits to break" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByText("Clean since Tue 13 Oct")).toBeVisible();
    await list.getByRole("button", { name: "Edit No sugary drinks" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("radiogroup", { name: "What kind" })).toHaveCount(0);
    await expect(dialog.getByLabel("Clean since")).toHaveValue("2026-11-02");
    await dialog.getByLabel("Habit name").fill("No fizzy drinks");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(list.getByText("No fizzy drinks")).toBeVisible();
  });

  test("the month calendar shows slips, and a tap logs or undoes one", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/habits");
    await page.getByRole("button", { name: "History for No sugary drinks" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: /21 November: slipped/ })).toBeVisible();
    await expect(dialog.getByText("19 clean, 2 slips in November")).toBeVisible();
    await dialog.getByRole("button", { name: /21 November: slipped/ }).click();
    await expect(dialog.getByRole("button", { name: /21 November: clean/ })).toBeVisible();
    await dialog.getByRole("button", { name: /10 November: clean/ }).click();
    await expect(dialog.getByRole("button", { name: /10 November: slipped/ })).toBeVisible();
    await expect(dialog.getByText("19 clean, 2 slips in November")).toBeVisible();
    // before clean since can't be tapped
    await expect(dialog.getByRole("button", { name: /^Sunday,? 1 November/ })).toBeDisabled();
  });

  test("the history page talks about clean days and slips", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/habits");
    await page.getByRole("button", { name: "History for No sugary drinks" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Stats and full history" }).click();
    await expect(page.getByText(/Habit to break · Clean since/)).toBeVisible();
    await expect(page.getByText("Clean run", { exact: true })).toBeVisible();
    await expect(page.getByText("Best clean run")).toBeVisible();
    await expect(page.getByRole("listitem", { name: /21 November: slipped/ })).toBeVisible();
    const legend = page.getByRole("list", { name: "Legend" });
    await expect(legend).toHaveText(/Clean.*Slipped/);
  });
});
