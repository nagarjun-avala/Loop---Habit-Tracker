import type { Page } from "@playwright/test";
import { expect, openToday, test } from "./support/test";

// The stand-in API's today is Sunday 22 November 2026.
const MOCK = "http://localhost:4000";
const taskBox = (page: Page, title: string) => page.getByRole("checkbox", { name: title, exact: true });
const tasksCard = (page: Page) => page.getByRole("region", { name: "Today’s to-dos" });

async function seed(page: Page) {
  await page.request.post(`${MOCK}/__test/tasks-seed`);
}

test.describe("tasks", () => {
  test("a task added on Today can be ticked, and stays ticked", async ({ signedIn: page }) => {
    await openToday(page, "tasks");
    const card = tasksCard(page);
    await expect(card.getByText("Nothing due today.")).toBeVisible();
    await card.getByRole("textbox", { name: "Add a to-do for today" }).fill("Buy milk");
    await card.getByRole("textbox", { name: "Add a to-do for today" }).press("Enter");
    await expect(taskBox(page, "Buy milk")).not.toBeChecked();
    await expect(card.getByText("1 of 1 left")).toBeVisible();
    await taskBox(page, "Buy milk").click();
    await expect(taskBox(page, "Buy milk")).toBeChecked();
    await expect(card.getByText("0 of 1 left")).toBeVisible();
    await page.reload();
    await expect(taskBox(page, "Buy milk")).toBeChecked();
    // and it is on the Done list
    await card.getByRole("link", { name: /All to-dos/ }).click();
    await page.getByRole("radio", { name: "Done", exact: true }).click();
    await expect(page.getByRole("region", { name: "Today" }).getByText("Buy milk")).toBeVisible();
  });

  test("ticking a task never moves the habit percentage", async ({ signedIn: page }) => {
    await seed(page);
    await openToday(page, "tasks");
    await expect(page.getByRole("img", { name: /habits done/ })).toHaveAccessibleName("5 of 7 habits done");
    await taskBox(page, "Call Mum").click();
    await expect(taskBox(page, "Call Mum")).toBeChecked();
    await expect(page.getByRole("img", { name: /habits done/ })).toHaveAccessibleName("5 of 7 habits done");
  });

  test("a weekly task rolls on to next week when it's ticked", async ({ signedIn: page }) => {
    await page.goto("/tasks");
    await page.getByRole("button", { name: "Add to-do" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("To-do", { exact: true }).fill("Call Mum");
    await dialog.getByLabel("Repeat").selectOption({ label: "Every week on Sunday" });
    await dialog.getByRole("button", { name: "Add to-do" }).click();
    await expect(dialog).toBeHidden();
    const row = page.getByTestId("task-row").filter({ hasText: "Call Mum" });
    await expect(row.getByText("Every week on Sun").locator("visible=true")).toBeVisible();
    await taskBox(page, "Call Mum").click();
    await expect(row.getByText("Next: Sun 29 Nov")).toBeVisible();
    await expect(page.getByRole("region", { name: "Next 7 days" }).getByText("Call Mum")).toBeVisible();
  });

  test("a late repeating task moves to its next date after today, and undo puts it back", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/tasks");
    const overdue = page.getByRole("region", { name: "Overdue" });
    await expect(overdue.getByText("Pay electricity bill")).toBeVisible();
    await expect(overdue.getByText("2 days late").locator("visible=true")).toBeVisible();
    await taskBox(page, "Pay electricity bill").click();
    // due on the 20th, ticked on the 22nd: next is 20 December, not a pile of missed months
    const row = page.getByTestId("task-row").filter({ hasText: "Pay electricity bill" });
    await expect(row.getByText("Next: Sun 20 Dec")).toBeVisible();
    await expect(overdue.getByText("Pay electricity bill")).toHaveCount(0);
    await taskBox(page, "Pay electricity bill").click();
    await expect(page.getByRole("region", { name: "Overdue" }).getByText("Pay electricity bill")).toBeVisible();
  });

  test("a custom repeat shows its next dates before saving", async ({ signedIn: page }) => {
    await page.goto("/tasks");
    await page.getByRole("button", { name: "Add to-do" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("To-do", { exact: true }).fill("Book club");
    await dialog.getByLabel("Repeat").selectOption("custom");
    await dialog.getByRole("radio", { name: "Month", exact: true }).click();
    await dialog.getByRole("radio", { name: "A weekday of the month" }).check();
    await dialog.getByLabel("Which week", { exact: true }).selectOption({ label: "Last" });
    await dialog.getByLabel("Weekday", { exact: true }).selectOption({ label: "Friday" });
    await expect(dialog.getByTestId("repeat-summary")).toContainText("Every month on the last Friday.");
    await expect(dialog.getByTestId("repeat-summary")).toContainText("Next: Fri 27 Nov, Fri 25 Dec, Fri 29 Jan.");
    await dialog.getByRole("radio", { name: "After N times", exact: true }).click();
    await dialog.getByLabel("Times", { exact: true }).fill("3");
    await dialog.getByRole("button", { name: "Add to-do" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("task-row").filter({ hasText: "Book club" }).getByText("Every month on the last Friday").locator("visible=true")).toBeVisible();
  });

  test("count from when I finish: the next date follows the tick", async ({ signedIn: page }) => {
    await page.goto("/tasks");
    await page.getByRole("button", { name: "Add to-do" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("To-do", { exact: true }).fill("Water the plants");
    await dialog.getByLabel("Date", { exact: true }).fill("2026-11-20");
    await dialog.getByLabel("Repeat").selectOption("custom");
    await dialog.getByRole("switch", { name: "Count from when I finish" }).click();
    await dialog.getByLabel("Every", { exact: true }).fill("3");
    await dialog.getByRole("radio", { name: "Days", exact: true }).click();
    await dialog.getByRole("button", { name: "Add to-do" }).click();
    await expect(dialog).toBeHidden();
    await taskBox(page, "Water the plants").click();
    await expect(page.getByTestId("task-row").filter({ hasText: "Water the plants" }).getByText("Next: Wed 25 Nov")).toBeVisible();
  });

  test("the Tasks page groups tasks by when they're due", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/tasks");
    for (const s of ["Overdue", "Today", "Next 7 days", "Later", "No date"]) await expect(page.getByRole("region", { name: s })).toBeVisible();
    await expect(page.getByRole("region", { name: "No date" }).getByText("Sort out old photos")).toBeVisible();
    await page.getByRole("radio", { name: "Repeating", exact: true }).click();
    await expect(page.getByText("Sort out old photos")).toHaveCount(0);
    await expect(page.getByText("Every year on 5 January").locator("visible=true")).toBeVisible();
  });

  test("editing and deleting a task", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/tasks");
    await page.getByRole("button", { name: "Edit Renew passport" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("To-do", { exact: true }).fill("Renew passport (online)");
    await dialog.getByRole("switch", { name: "Set a date" }).click();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("region", { name: "No date" }).getByText("Renew passport (online)")).toBeVisible();
    await page.getByRole("button", { name: "Delete Sort out old photos" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete to-do" }).click();
    await expect(page.getByText("Sort out old photos")).toHaveCount(0);
  });

  test("a past day shows the tasks ticked on it", async ({ signedIn: page }) => {
    await seed(page);
    await openToday(page, "tasks");
    await page.getByRole("button", { name: /Fri 20/ }).click();
    await expect(page.getByRole("heading", { name: "To-dos on Fri 20 Nov" })).toBeVisible();
    await expect(page.getByText("Book dentist")).toBeVisible();
    await expect(page.getByText("Was due Thu 19 Nov")).toBeVisible();
  });
});

test.describe("custom habit repeats", () => {
  test("a habit every 2 days is only expected on its days", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Add habit" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Long run");
    await dialog.getByRole("radio", { name: "Custom", exact: true }).click();
    await dialog.getByLabel("Every", { exact: true }).fill("2");
    await dialog.getByRole("radio", { name: "Days", exact: true }).click();
    await dialog.getByLabel("Starting", { exact: true }).fill("2026-11-21");
    await expect(dialog.getByTestId("repeat-summary")).toContainText("Every 2 days.");
    await expect(dialog.getByTestId("repeat-summary")).toContainText("Next: Mon 23 Nov, Wed 25 Nov, Fri 27 Nov.");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Every 2 days").locator("visible=true").first()).toBeVisible();
    // started yesterday: today (the 22nd) is a day off
    await openToday(page);
    const rest = page.getByRole("region", { name: "Not scheduled today" }).or(page.locator("section", { hasText: "Not scheduled today" }));
    await expect(rest.getByText("Long run")).toBeVisible();
  });

  test("a monthly habit on the 1st and 15th", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Custom", exact: true }).click();
    await dialog.getByLabel("Every", { exact: true }).fill("1");
    await dialog.getByRole("radio", { name: "Month", exact: true }).click();
    await dialog.getByRole("button", { name: "Day 1", exact: true }).click();
    await dialog.getByRole("button", { name: "Day 15", exact: true }).click();
    await dialog.getByRole("button", { name: "Day 22", exact: true }).click();
    await expect(dialog.getByTestId("repeat-summary")).toContainText("Every month on the 1st and 15th.");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Every month on the 1st and 15th").locator("visible=true").first()).toBeVisible();
  });
});
