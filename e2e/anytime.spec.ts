import type { Page } from "@playwright/test";
import { alert, checkbox, expect, openToday, ring, test } from "./support/test";

// Habits with no set time ("Anytime"): no time field, but all the repeat options still apply.

const anytime = (page: Page) => page.getByRole("heading", { name: "Anytime", exact: true });
const dialogOf = (page: Page) => page.getByRole("dialog");

/** Opens the Add habit dialog, names the habit, and switches "Set a time" off. */
async function startAnytimeHabit(page: Page, name: string) {
  await page.getByRole("button", { name: "Add habit" }).click();
  const dialog = dialogOf(page);
  await dialog.getByLabel("Habit name").fill(name);
  await dialog.getByRole("switch", { name: "Set a time" }).click();
  return dialog;
}

test.describe("making a habit without a time", () => {
  test("turning off 'Set a time' hides the time choices, and the habit lands under Anytime", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = dialogOf(page);
    await dialog.getByLabel("Habit name").fill("Tidy up");
    await expect(dialog.getByLabel("Time", { exact: true })).toBeVisible(); // a time is the default
    await dialog.getByRole("switch", { name: "Set a time" }).click();
    await expect(dialog.getByLabel("Time", { exact: true })).toHaveCount(0);
    await expect(dialog.getByRole("radiogroup", { name: "Time of day" })).toHaveCount(0);
    await expect(dialog.getByText("No set time")).toBeVisible();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();

    await expect(anytime(page)).toBeVisible();
    const row = page.getByRole("listitem").filter({ hasText: "Tidy up" });
    await expect(row).toContainText("Any time");
    await expect(row).not.toContainText(/AM|PM/);
    await expect(ring(page)).toHaveAccessibleName("5 of 8 habits done"); // an every-day habit counts today
  });

  test("an Anytime habit can be ticked, and stays ticked", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = await startAnytimeHabit(page, "Tidy up");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await checkbox(page, "Tidy up").click();
    await expect(ring(page)).toHaveAccessibleName("6 of 8 habits done");
    await page.reload();
    await expect(checkbox(page, "Tidy up")).toBeChecked();
  });

  test("it can be set to '3 times a week'", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = await startAnytimeHabit(page, "Go for a run");
    await dialog.getByRole("radio", { name: "Per week" }).click();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "Go for a run" });
    await expect(row).toContainText("0 of 3 this week");
    await expect(row).not.toContainText(/AM|PM/);
    await checkbox(page, "Go for a run").click();
    await expect(row).toContainText("1 of 3 this week");
  });

  test("it can be set to chosen days, and is a rest day when today isn't one of them", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = await startAnytimeHabit(page, "Plan the week");
    await dialog.getByRole("radio", { name: "Some days" }).click();
    await dialog.getByRole("button", { name: "Weekdays" }).click();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    // today is a Sunday: not one of the weekdays
    await expect(page.getByRole("region", { name: "Not scheduled today" })).toContainText("Plan the week");
    await expect(page.getByRole("region", { name: "Not scheduled today" })).toContainText("Weekdays");
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
  });

  test("custom days that include today count today", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = await startAnytimeHabit(page, "Call a friend");
    await dialog.getByRole("radio", { name: "Some days" }).click();
    await dialog.getByRole("button", { name: "Weekends" }).click(); // Sat + Sun
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(page.getByRole("region", { name: "Anytime" })).toContainText("Call a friend");
    await expect(page.getByRole("region", { name: "Not scheduled today" })).not.toContainText("Call a friend");
    await expect(ring(page)).toHaveAccessibleName("5 of 8 habits done");
  });
});

test.describe("where Anytime habits are listed", () => {
  test("after the timed groups on Today", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = await startAnytimeHabit(page, "Tidy up");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(anytime(page)).toBeVisible();
    const y = async (name: string) => (await page.getByRole("heading", { name, exact: true }).boundingBox())!.y;
    expect(await y("Anytime")).toBeGreaterThan(await y("Evening"));
  });

  test("the Habits page has no empty Anytime card, then shows one after the others", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await expect(page.getByText("8 habits")).toBeVisible();
    await expect(anytime(page)).toHaveCount(0);
    const dialog = await startAnytimeHabit(page, "Tidy up");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(anytime(page)).toBeVisible();
    const y = async (name: string) => (await page.getByRole("heading", { name, exact: true }).boundingBox())!.y;
    expect(await y("Anytime")).toBeGreaterThan(await y("Evening"));
    await expect(page.getByRole("listitem").filter({ hasText: "Tidy up" })).toContainText("Any time");
  });
});

test.describe("changing between timed and Anytime", () => {
  test("a timed habit can become Anytime, and back with a time", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await expect(page.getByText("8 habits")).toBeVisible();

    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    let dialog = dialogOf(page);
    await expect(dialog.getByRole("switch", { name: "Set a time" })).toBeChecked(); // it has a time now
    await dialog.getByRole("switch", { name: "Set a time" }).click();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(anytime(page)).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Read 20 pages" })).toContainText("Any time");

    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    dialog = dialogOf(page);
    await expect(dialog.getByRole("switch", { name: "Set a time" })).not.toBeChecked();
    await dialog.getByRole("switch", { name: "Set a time" }).click();
    await dialog.getByLabel("Time", { exact: true }).fill("15:30");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("listitem").filter({ hasText: "Read 20 pages" })).toContainText("3:30 PM");
    await expect(anytime(page)).toHaveCount(0); // nothing left in Anytime
  });

  test("an Anytime habit keeps its repeat setting when edited", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await expect(page.getByText("8 habits")).toBeVisible();
    const dialog = await startAnytimeHabit(page, "Go for a run");
    await dialog.getByRole("radio", { name: "Per week" }).click();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await page.getByRole("button", { name: "Edit Go for a run" }).click();
    const edit = dialogOf(page);
    await expect(edit.getByRole("radio", { name: "Per week" })).toBeChecked();
    await expect(edit.getByText("3 times a week")).toBeVisible();
  });

  test("a timed habit still needs a time unless 'Set a time' is switched off", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = dialogOf(page);
    await dialog.getByLabel("Habit name").fill("Stretch");
    await dialog.getByLabel("Time", { exact: true }).fill("");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(alert(page)).toHaveText("Pick a time for this habit.");
    await dialog.getByRole("switch", { name: "Set a time" }).click();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();
    await expect(checkbox(page, "Stretch")).toBeVisible();
  });
});
