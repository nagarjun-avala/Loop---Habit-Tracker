import type { Page } from "@playwright/test";
import { expect, openToday, test } from "./support/test";

const HABIT = "Drink 2 glasses of water";
const row = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name }).first();
const badge = (page: Page, name: string) => row(page, name).getByTestId("habit-badge");

async function editHabit(page: Page, name: string) {
  await page.goto("/habits");
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test.describe("habit icons and colours", () => {
  test("a habit with none shows its first letter in the neutral colour", async ({ signedIn: page }) => {
    await openToday(page);
    const b = badge(page, HABIT);
    await expect(b).toHaveText("D");
    await expect(b).not.toHaveAttribute("data-icon");
    await expect(b).not.toHaveAttribute("data-color");
  });

  test("picking an icon and colour saves them and shows them on Today, Habits and Analytics", async ({ signedIn: page }) => {
    await editHabit(page, HABIT);
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Change icon and colour" }).click();
    await dialog.getByRole("radiogroup", { name: "Colour" }).getByRole("radio", { name: "Blue" }).click();
    await dialog.getByRole("radiogroup", { name: "Icon" }).getByRole("radio", { name: "Water" }).click();
    await expect(dialog.getByText("Water · Blue")).toBeVisible();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();

    await expect(badge(page, HABIT)).toHaveAttribute("data-icon", "droplet");
    await expect(badge(page, HABIT)).toHaveAttribute("data-color", "blue");

    await page.reload();
    await expect(badge(page, HABIT)).toHaveAttribute("data-icon", "droplet");

    await openToday(page);
    await expect(badge(page, HABIT)).toHaveAttribute("data-color", "blue");

    await page.goto("/analytics");
    await expect(badge(page, HABIT)).toHaveAttribute("data-icon", "droplet");
  });

  test("a new habit can be given a look, and it can be taken off again", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: /add habit/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Walk the dog");
    await dialog.getByRole("button", { name: "Change icon and colour" }).click();
    await dialog.getByRole("radio", { name: "Pet" }).click();
    await dialog.getByRole("radio", { name: "Amber" }).click();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();
    await expect(badge(page, "Walk the dog")).toHaveAttribute("data-icon", "dog");

    await page.getByRole("button", { name: "Edit Walk the dog" }).click();
    await dialog.getByRole("button", { name: "Change icon and colour" }).click();
    await dialog.getByRole("radio", { name: /No icon/ }).click();
    await dialog.getByRole("radio", { name: "No colour" }).click();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(badge(page, "Walk the dog")).toHaveText("W");
    await expect(badge(page, "Walk the dog")).not.toHaveAttribute("data-color");
  });
});
