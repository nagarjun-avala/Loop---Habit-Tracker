import { checkbox, expect, openToday, ring, test } from "./support/test";

// The demo "today" is Sunday 22 November 2026; the strip shows Mon 16 - Sun 22.
const day = (page: import("@playwright/test").Page, label: string) => page.getByRole("button", { name: new RegExp(`^${label}`) });
const journalRow = (page: import("@playwright/test").Page) => page.getByRole("listitem").filter({ hasText: "Write a journal entry" });

test.describe("looking at and fixing an earlier day", () => {
  test("choosing a day in the strip switches to that day, and 'Back to today' returns", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(day(page, "Sun 22")).toHaveAttribute("aria-pressed", "true");
    await day(page, "Fri 20").click();
    await expect(page.getByText("Editing a past day")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Friday,? 20 November/);
    await expect(page.getByRole("heading", { name: /Habits on Fri 20 Nov/ })).toBeVisible();
    await expect(day(page, "Fri 20")).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Back to today" }).click();
    await expect(page.getByText("Editing a past day")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Today’s habits" })).toBeVisible();
  });

  test("an earlier day shows what was done that day", async ({ signedIn: page }) => {
    await openToday(page);
    await day(page, "Fri 20").click();
    // on Friday the 20th the journal had been done (its run ends Saturday 21st) and the weekdays habit was done too
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    await expect(checkbox(page, "Two-hour deep work block")).toBeChecked();
    await expect(ring(page)).toHaveAccessibleName(/habits done/);
  });

  test("fixing an earlier day is saved, and today's streak reflects it", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(journalRow(page).getByText("12 day streak").locator("visible=true")).toBeVisible();

    await day(page, "Sat 21").click(); // yesterday: the last day of the journal streak
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    await checkbox(page, "Write a journal entry").click();
    await expect(checkbox(page, "Write a journal entry")).not.toBeChecked();

    await page.getByRole("button", { name: "Back to today" }).click();
    await expect(journalRow(page).getByText("No streak").locator("visible=true")).toBeVisible(); // yesterday is now a miss

    await page.reload();
    await day(page, "Sat 21").click();
    await expect(checkbox(page, "Write a journal entry")).not.toBeChecked(); // still saved
  });

  test("if the server refuses an earlier-day change, it is undone", async ({ signedIn: page, mock }) => {
    await openToday(page);
    await day(page, "Sat 21").click();
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    await mock.configure({ failNext: [{ method: "DELETE", match: "/completions/" }] });
    await checkbox(page, "Write a journal entry").click();
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toBeVisible();
  });

  test("a habit that didn't exist yet isn't shown on an earlier day", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    await page.getByRole("dialog").getByLabel("Habit name").fill("Brand new habit");
    await page.getByRole("dialog").getByRole("button", { name: "Add habit" }).click();
    await expect(checkbox(page, "Brand new habit")).toBeVisible();
    await day(page, "Fri 20").click();
    await expect(page.getByRole("heading", { name: /Habits on Fri 20 Nov/ })).toBeVisible();
    await expect(checkbox(page, "Brand new habit")).toHaveCount(0);
  });

  test("the day's percentage in the strip updates as you tick", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(day(page, "Sun 22")).toContainText("71%");
    await checkbox(page, "Write a journal entry").click();
    await expect(day(page, "Sun 22")).toContainText("86%");
  });
});

test.describe("moving between weeks", () => {
  test("arrows move a week back and forth, and you can't go past this week", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByText("16 – 22 Nov")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next week" })).toBeDisabled();
    await page.getByRole("button", { name: "Previous week" }).click();
    await expect(page.getByText("9 – 15 Nov")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next week" })).toBeEnabled();
    await day(page, "Wed 11").click();
    await expect(page.getByText("Editing a past day")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Habits on Wed 11 Nov/ })).toBeVisible();
    await page.getByRole("button", { name: "Next week" }).click();
    await expect(page.getByText("16 – 22 Nov")).toBeVisible();
  });
});

test.describe("a habit's month calendar", () => {
  test("shows the month, and tapping a day fixes it and updates the streak", async ({ signedIn: page }) => {
    await page.goto("/habits");
    const row = page.getByRole("listitem").filter({ hasText: "Read 20 pages" });
    await expect(row.getByText("33 day streak").locator("visible=true")).toBeVisible();

    await page.getByRole("button", { name: "History for Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Read 20 pages" })).toBeVisible();
    await expect(dialog.getByText("November 2026")).toBeVisible();
    await expect(dialog.getByText("22 days done in November")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Next month" })).toBeDisabled(); // can't go into the future

    await dialog.getByRole("button", { name: /10 November: done/ }).click();
    await expect(dialog.getByRole("button", { name: /10 November: not done/ })).toBeVisible();
    await expect(dialog.getByText("21 days done in November")).toBeVisible();

    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(row.getByText("12 day streak").locator("visible=true")).toBeVisible(); // Nov 11-22 is now the unbroken run
  });

  test("goes back a month", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "History for Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Previous month" }).click();
    await expect(dialog.getByText("October 2026")).toBeVisible();
    await expect(dialog.getByText("11 days done in October")).toBeVisible(); // the run started on 21 October
  });

  test("a new habit can't be ticked for days before it existed", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await expect(page.getByText("8 habits")).toBeVisible(); // wait for the list before acting
    await page.getByRole("button", { name: "Add habit" }).click();
    await page.getByRole("dialog").getByLabel("Habit name").fill("Started today");
    await page.getByRole("dialog").getByRole("button", { name: "Add habit" }).click();
    await page.getByRole("button", { name: "History for Started today" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: /21 November/ })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: /22 November/ })).toBeEnabled();
  });
});
