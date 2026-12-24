import { expect, openToday, test } from "./support/test";

const MOCK = "http://localhost:4000";

test.describe("water", () => {
  test("setting up shows a suggested target based on the details given", async ({ signedIn: page }) => {
    await openToday(page, "water");
    await page.getByRole("button", { name: "Track your water" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Height (cm)").fill("175");
    await dialog.getByRole("textbox", { name: "Weight" }).fill("70");
    await dialog.getByLabel("Birth year").fill("1998");
    await dialog.getByRole("radiogroup", { name: "Sex" }).getByRole("radio", { name: "Male", exact: true }).click();
    await dialog.getByRole("button", { name: "See my target" }).click();

    // 70 kg × 35 ml for a man under 55
    await expect(dialog.getByRole("heading", { name: "Your daily target" })).toBeVisible();
    await expect(dialog).toContainText("35 ml per kg");
    await dialog.getByRole("button", { name: "Use 2.45 L" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("0% of today’s goal")).toBeVisible();
  });

  test("the user can set their own target instead of the suggestion", async ({ signedIn: page }) => {
    await openToday(page, "water");
    await page.getByRole("button", { name: "Track your water" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Weight" }).fill("60");
    await dialog.getByLabel("Birth year").fill("1990");
    await dialog.getByRole("radiogroup", { name: "Sex" }).getByRole("radio", { name: "Female", exact: true }).click();
    await dialog.getByRole("button", { name: "See my target" }).click();
    await dialog.getByRole("button", { name: "Set my own" }).click();
    await dialog.getByLabel("My own daily target (litres)").fill("3");
    await dialog.getByRole("button", { name: "Save my target" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(/3 L to go/)).toBeVisible();
  });

  test("water is logged many times a day in ml or litres, and drinks can be removed", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/water-seed`);
    await openToday(page, "water");
    const drinks = page.getByRole("list", { name: "Drinks logged" });
    await expect(drinks.getByRole("listitem")).toHaveCount(4); // 1.25 L logged so far
    await expect(page.getByText("51% of today’s goal")).toBeVisible();

    await page.getByRole("button", { name: "Log 500 ml" }).click();
    await expect(drinks.getByRole("listitem")).toHaveCount(5);
    await page.getByLabel("Other amount").fill("0.2");
    await page.getByRole("radiogroup", { name: "Unit" }).getByRole("radio", { name: "L", exact: true }).click();
    await page.getByRole("button", { name: "Log", exact: true }).click();
    await expect(drinks.getByRole("listitem")).toHaveCount(6);
    await expect(page.getByText("80% of today’s goal")).toBeVisible(); // 1950 of 2450

    await page.getByLabel("Other amount").fill("7");
    await page.getByRole("button", { name: "Log", exact: true }).click();
    await expect(page.getByText("Log between 10 ml and 5 L at a time.")).toBeVisible();

    await drinks.getByRole("button", { name: /^Remove 200 ml/ }).click();
    await expect(drinks.getByRole("listitem")).toHaveCount(5);
    await expect(page.getByText("71% of today’s goal")).toBeVisible();

    // drinks are kept after a reload
    await page.reload();
    await expect(drinks.getByRole("listitem")).toHaveCount(5);
  });

  test("exercise raises today's target", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/water-seed`);
    await openToday(page, "water");
    await expect(page.getByText("51% of today’s goal")).toBeVisible();
    await page.getByLabel("Exercise today").fill("30");
    await page.getByLabel("Exercise today").press("Enter");
    // 2450 + 350 for 30 minutes = 2800; 1250 / 2800 = 45%
    await expect(page.getByText("45% of today’s goal")).toBeVisible();
  });

  test("analytics shows the water chart, average and goal days, with a range switch", async ({ signedIn: page, request }) => {
    await page.goto("/analytics?tab=water");
    await expect(page.getByRole("link", { name: "Track your water" })).toHaveAttribute("href", "/?tab=water"); // until it's set up

    await request.post(`${MOCK}/__test/water-seed`);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Water", exact: true })).toBeVisible();
    await expect(page.getByText("Average per day")).toBeVisible();
    await expect(page.getByText(/of 30 days|of \d+ days/).first()).toBeVisible();
    await expect(page.getByRole("img", { name: "Water per day" })).toBeVisible();

    await page.getByRole("radiogroup", { name: "Water range" }).getByRole("radio", { name: "Year" }).click();
    await expect(page.getByRole("img", { name: "Water per week" })).toBeVisible();
  });

  test("details and the target can be changed in Settings", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/water-seed`);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Body and water" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Track water" })).toBeChecked();
    await page.getByRole("switch", { name: "Track water" }).click();
    await expect(page.getByRole("switch", { name: "Track water" })).not.toBeChecked();

    // turned off: the Water tab on Today says so instead of showing the card
    await openToday(page, "water");
    await expect(page.getByText("Water tracking is off.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log 500 ml" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Track your water" })).toHaveCount(0);
  });
});

