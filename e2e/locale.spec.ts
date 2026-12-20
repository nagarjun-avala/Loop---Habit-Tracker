import { expect, openToday, test } from "./support/test";

test.describe("language and region", () => {
  test("India is the default: day first, 12-hour clock, lakh grouping", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await expect(page.getByLabel("Region")).toHaveValue("en-IN");
    await expect(page.getByRole("radio", { name: "Region default" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("12-hour in India.")).toBeVisible();
    await expect(page.getByTestId("format-preview")).toContainText(/[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ · \d{1,2}:\d{2} (AM|PM) · 1,00,000/);
    await expect(page.getByLabel("Language")).toHaveValue("en");
  });

  test("the United States puts the month first; the UK uses a 24-hour clock", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const saved = page.waitForRequest((r) => r.url().endsWith("/api/v1/me") && r.method() === "PATCH");
    await page.getByLabel("Region").selectOption("en-US");
    expect((await saved).postDataJSON()).toEqual({ locale: "en-US" });
    await expect(page.getByTestId("format-preview")).toContainText(/[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2} · \d{1,2}:\d{2} (AM|PM) · 100,000/);

    await page.getByLabel("Region").selectOption("en-GB");
    await expect(page.getByText("24-hour in United Kingdom.")).toBeVisible();
    await expect(page.getByTestId("format-preview")).toContainText(/[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ · \d{2}:\d{2} · 100,000/);

    // kept after a reload
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByLabel("Region")).toHaveValue("en-GB");
  });

  test("a 24-hour clock shows habit times as 07:00 on Today", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByText("7:00 AM").first()).toBeVisible();
    await page.goto("/settings");
    await page.getByRole("radio", { name: "24-hour" }).click();
    await expect(page.getByTestId("format-preview")).toContainText(/· \d{2}:\d{2} ·/);
    await page.waitForTimeout(600);
    await page.getByRole("link", { name: "Today" }).first().click();
    await expect(page.getByText("07:00").first()).toBeVisible();
    await expect(page.getByText("7:00 AM")).toHaveCount(0);

    // and stays that way after a reload (read from the account)
    await page.reload();
    await expect(page.getByText("07:00").first()).toBeVisible();
  });

  test("12-hour can be chosen in a 24-hour region", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByLabel("Region").selectOption("en-GB");
    await page.getByRole("radio", { name: "12-hour" }).click();
    await expect(page.getByTestId("format-preview")).toContainText(/· \d{1,2}:\d{2} (AM|PM) ·/);
  });
});
