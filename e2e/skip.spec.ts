import { checkbox, expect, openToday, ring, test } from "./support/test";

const row = (page: import("@playwright/test").Page, name: string) => page.getByRole("listitem").filter({ hasText: name });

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

test.describe("taking a break", () => {
  test("a break skips every habit, and ending it brings them back", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByLabel("First day").fill("2026-11-22");
    await page.getByLabel("Last day").fill("2026-11-28");
    await page.getByRole("button", { name: "Take a break" }).click();
    const breaks = page.getByRole("list", { name: "Breaks" });
    await expect(breaks).toContainText("22 – 28 Nov");
    await expect(breaks).toContainText("On a break");

    await openToday(page);
    await expect(row(page, "Write a journal entry")).toContainText("Skipped");
    await expect(row(page, "Write a journal entry")).toContainText("12 day streak");

    await page.goto("/settings");
    await page.getByRole("button", { name: "End break" }).click();
    await expect(page.getByRole("list", { name: "Breaks" })).toHaveCount(0);
    await openToday(page);
    await expect(row(page, "Write a journal entry")).not.toContainText("Skipped");
  });

  test("a break that ends before it starts is refused", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByLabel("First day").fill("2026-11-28");
    await page.getByLabel("Last day").fill("2026-11-22");
    await page.getByRole("button", { name: "Take a break" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "last day" })).toHaveText("The last day must be on or after the first day");
  });
});
