import type { Page } from "@playwright/test";
import { expect, openToday, test } from "./support/test";

/** The stand-in API lives in November: move its "today". */
const setToday = (page: Page, today: string) =>
  page.route(/\/api\/v1\/habits(\?.*)?$/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), today, date: today } });
  });
const fireworks = (page: Page) => page.getByTestId("new-year-fireworks");
const card = (page: Page) => page.getByRole("region", { name: "Happy New Year" });

test("fireworks play once, then the card stays until it is removed", async ({ signedIn: page }) => {
  await setToday(page, "2027-01-01");
  await openToday(page);
  await expect(fireworks(page)).toBeVisible();
  await expect(card(page)).toContainText("Welcome to 2027.");
  await expect(fireworks(page)).toHaveCount(0); // over by themselves

  await page.reload();
  await expect(card(page)).toBeVisible();
  await expect(fireworks(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Remove this greeting" }).click();
  await expect(card(page)).toHaveCount(0);
  await openToday(page);
  await expect(card(page)).toHaveCount(0);
});

test("a click or a key skips the fireworks", async ({ signedIn: page }) => {
  await setToday(page, "2027-01-03");
  for (const skip of [() => fireworks(page).click(), () => page.keyboard.press("Escape")]) {
    await page.goto("/");
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("loop-new-year")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await expect(fireworks(page)).toBeVisible();
    await skip();
    await expect(fireworks(page)).toHaveCount(0, { timeout: 1500 });
    await expect(card(page)).toBeVisible();
  }
});

test("no fireworks for people who asked for less motion", async ({ signedIn: page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setToday(page, "2027-01-02");
  await openToday(page);
  await expect(card(page)).toBeVisible();
  await expect(fireworks(page)).toHaveCount(0);
});

for (const day of ["2026-12-31", "2027-01-04"]) {
  test(`nothing on ${day}`, async ({ signedIn: page }) => {
    await setToday(page, day);
    await openToday(page);
    await expect(card(page)).toHaveCount(0);
    await expect(fireworks(page)).toHaveCount(0);
  });
}
