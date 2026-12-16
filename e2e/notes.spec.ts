import { checkbox, expect, openToday, test } from "./support/test";

const row = (page: import("@playwright/test").Page, name: string) => page.getByRole("listitem").filter({ hasText: name });
const day = (page: import("@playwright/test").Page, label: string) => page.getByRole("button", { name: new RegExp(`^${label}`) });

test.describe("notes on check-ins", () => {
  test("a note is saved on today's habit, kept after unticking, and can be edited and removed", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add a note to Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Add a note" })).toBeVisible();
    await dialog.getByLabel("Note").fill("  Finished chapter 4  ");
    await dialog.getByRole("button", { name: "Save note" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row(page, "Read 20 pages")).toContainText("Finished chapter 4");

    // the note belongs to the day, not to the tick
    await checkbox(page, "Read 20 pages").click();
    await expect(checkbox(page, "Read 20 pages")).not.toBeChecked();
    await page.reload();
    await expect(row(page, "Read 20 pages")).toContainText("Finished chapter 4");

    await page.getByRole("button", { name: "Edit note for Read 20 pages" }).click();
    await expect(dialog.getByLabel("Note")).toHaveValue("Finished chapter 4");
    await dialog.getByLabel("Note").fill("Finished chapter 5");
    await dialog.getByRole("button", { name: "Save note" }).click();
    await expect(row(page, "Read 20 pages")).toContainText("Finished chapter 5");

    await page.getByRole("button", { name: "Edit note for Read 20 pages" }).click();
    await dialog.getByRole("button", { name: "Remove note" }).click();
    await expect(row(page, "Read 20 pages")).not.toContainText("Finished chapter");
    await expect(page.getByRole("button", { name: "Add a note to Read 20 pages" })).toBeVisible();
  });

  test("a skipped day can carry a note saying why", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Skip Write a journal entry for this day" }).click();
    await page.getByRole("button", { name: "Add a note to Write a journal entry" }).click();
    await page.getByRole("dialog").getByLabel("Note").fill("Travelling");
    await page.getByRole("dialog").getByRole("button", { name: "Save note" }).click();
    await expect(row(page, "Write a journal entry")).toContainText("Skipped");
    await expect(row(page, "Write a journal entry")).toContainText("Travelling");
  });

  test("a note on an earlier day stays on that day and shows in the month calendar", async ({ signedIn: page }) => {
    await openToday(page);
    await day(page, "Fri 20").click();
    await expect(page.getByRole("heading", { name: /Habits on Fri 20 Nov/ })).toBeVisible();
    await page.getByRole("button", { name: "Add a note to Read 20 pages" }).click();
    await page.getByRole("dialog").getByLabel("Note").fill("Read on the train");
    await page.getByRole("dialog").getByRole("button", { name: "Save note" }).click();
    await expect(row(page, "Read 20 pages")).toContainText("Read on the train");

    await page.getByRole("button", { name: "Back to today" }).click();
    await expect(row(page, "Read 20 pages")).not.toContainText("Read on the train");

    await page.goto("/habits");
    await page.getByRole("button", { name: "History for Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: /20 November: done, has a note/ })).toBeVisible();
    await expect(dialog.getByRole("region", { name: "Notes this month" })).toContainText("Read on the train");
  });

  test("a failed save keeps the dialog open with what was typed", async ({ signedIn: page, mock }) => {
    await openToday(page);
    await mock.configure({ failNext: [{ method: "PUT", match: "/notes/" }] });
    await page.getByRole("button", { name: "Add a note to Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Note").fill("Will this save?");
    await dialog.getByRole("button", { name: "Save note" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByLabel("Note")).toHaveValue("Will this save?");
  });
});
