import { expect, test } from "./support/test";

const row = (page: import("@playwright/test").Page, name: string) => page.getByRole("listitem").filter({ hasText: name });

test.describe("per-habit reminders", () => {
  test("a habit can get its own reminder times, kept sorted, and they can be removed again", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("switch", { name: "Remind me" })).toHaveAttribute("aria-checked", "false");
    await dialog.getByRole("switch", { name: "Remind me" }).click();
    await dialog.getByLabel("Reminder 1", { exact: true }).fill("21:30");
    await dialog.getByRole("button", { name: "Add a time" }).click();
    await dialog.getByLabel("Reminder 2", { exact: true }).fill("07:15");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, "Read 20 pages")).toContainText("Reminders at 7:15 AM, 9:30 PM");

    // saved on the server: still there after a reload, and the form opens with them in order
    await page.reload();
    await expect(row(page, "Read 20 pages")).toContainText("7:15 AM, 9:30 PM");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    await expect(dialog.getByLabel("Reminder 1", { exact: true })).toHaveValue("07:15");
    await expect(dialog.getByLabel("Reminder 2", { exact: true })).toHaveValue("21:30");

    // removing every time turns reminders off for the habit
    await dialog.getByRole("button", { name: "Remove reminder 2" }).click();
    await dialog.getByRole("button", { name: "Remove reminder 1" }).click();
    await expect(dialog.getByRole("switch", { name: "Remind me" })).toHaveAttribute("aria-checked", "false");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, "Read 20 pages")).not.toContainText("Reminders at");
  });

  test("a new habit's first reminder starts at the habit's own time, and at most five can be added", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Add habit" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Drink water");
    await dialog.getByLabel("Time", { exact: true }).fill("10:00");
    await dialog.getByRole("switch", { name: "Remind me" }).click();
    await expect(dialog.getByLabel("Reminder 1", { exact: true })).toHaveValue("10:00");
    for (let i = 0; i < 4; i++) await dialog.getByRole("button", { name: "Add a time" }).click();
    await expect(dialog.getByLabel("Reminder 5", { exact: true })).toHaveValue("14:00");
    await expect(dialog.getByRole("button", { name: "Add a time" })).toBeHidden();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();
    await expect(row(page, "Drink water")).toContainText("10:00 AM, 11:00 AM, 12:00 PM, 1:00 PM, 2:00 PM");
  });

  test("an empty reminder time is caught before saving", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("switch", { name: "Remind me" }).click();
    await dialog.getByLabel("Reminder 1", { exact: true }).fill("");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Fill in each reminder time, or remove it.");
  });

  test("when reminder emails are off in Settings, the form says so", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("switch", { name: "Daily reminder" }).click();
    await expect(page.getByRole("switch", { name: "Daily reminder" })).toHaveAttribute("aria-checked", "false");
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("switch", { name: "Remind me" }).click();
    await expect(dialog.getByText("Reminder emails are off.")).toBeVisible();
  });
});
