import { expect, openTab, openToday, ring, test } from "./support/test";

const MOCK = "http://localhost:4000";
const PAGES = [
  { path: "/", list: "Sections of the day", tabs: ["Habits", "To-dos", "Mood", "Water", "Sleep", "Money"] },
  { path: "/analytics", list: "Analytics sections", tabs: ["Habits", "Mood", "Water", "Sleep", "Money"] },
];

test.describe("tabs on Today and Analytics", () => {
  for (const { path, list, tabs } of PAGES) {
    test(`${path}: each tab shows its own section, and the address remembers it`, async ({ signedIn: page }) => {
      await page.goto(path);
      const row = page.getByRole("tablist", { name: list });
      await expect(row.getByRole("tab")).toHaveText(tabs);
      for (const name of tabs) {
        await row.getByRole("tab", { name }).click();
        await expect(row.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
        await expect(page.getByRole("tabpanel")).toHaveCount(1); // the others are hidden
        await expect(page.getByRole("tabpanel", { name })).toContainText(/\w/);
      }
      await expect(page).toHaveURL(/\?tab=money$/);
      await page.reload();
      await expect(page.getByRole("tabpanel", { name: "Money" })).toBeVisible();
      await row.getByRole("tab", { name: "Habits" }).click();
      await expect(page).not.toHaveURL(/tab=/);
    });
  }

  test("arrow keys, Home and End move between tabs", async ({ signedIn: page }) => {
    await page.goto("/analytics");
    const tab = (name: string) => page.getByRole("tab", { name });
    await tab("Habits").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab("Mood")).toBeFocused();
    await expect(page.getByRole("tabpanel", { name: "Mood" })).toBeVisible();
    await page.keyboard.press("End");
    await expect(tab("Money")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(tab("Habits")).toBeFocused();
  });

  test("a range picked on one tab is still there after a look at another", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/water-seed`);
    await page.goto("/analytics?tab=water");
    const week = page.getByRole("radiogroup", { name: "Water range" }).getByRole("radio", { name: "7 days" });
    await week.click();
    await openTab(page, "sleep");
    await openTab(page, "water");
    await expect(week).toHaveAttribute("aria-checked", "true");
  });

  test("with no habits, what else was logged still shows", async ({ signedIn: page, request }) => {
    for (const seed of ["water-seed", "sleep-seed", "money-seed"]) await request.post(`${MOCK}/__test/${seed}`);
    const { habits } = await (await page.request.get("http://localhost:3000/api/v1/habits")).json();
    for (const h of habits) await page.request.delete(`http://localhost:3000/api/v1/habits/${h.id}`);

    await page.goto("/analytics");
    await expect(page.getByText("No data yet")).toBeVisible();
    await openTab(page, "water");
    await expect(page.getByRole("img", { name: "Water per day" })).toBeVisible();
    await openTab(page, "sleep");
    await expect(page.getByRole("img", { name: "Sleep per day" })).toBeVisible();
    await openTab(page, "money");
    await expect(page.getByText("Income vs spending, running total")).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("Nothing to do today")).toBeVisible();
    await openTab(page, "water");
    await expect(page.getByRole("list", { name: "Drinks logged" })).toBeVisible();
    await openTab(page, "sleep");
    await expect(page.getByRole("list", { name: "Sleeps logged" })).toBeVisible();
  });

  test("on an earlier day Money is left out, and an open Money tab goes back to Habits", async ({ signedIn: page }) => {
    await openToday(page, "money");
    await page.getByRole("button", { name: /Fri 20/ }).click();
    await expect(page.getByRole("tab", { name: "Money" })).toHaveCount(0);
    await expect(page.getByRole("tabpanel", { name: "Habits" })).toBeVisible();
    await openTab(page, "tasks");
    await expect(page.getByText("Nothing was due or done that day.")).toBeVisible();
  });

  test("the Tasks tab counts what's still to do today, late tasks included", async ({ signedIn: page, request }) => {
    const tab = page.getByRole("tab", { name: /^To-dos/ });
    await openToday(page);
    await expect(tab).toHaveAccessibleName("To-dos"); // no number when nothing is due
    await request.post(`${MOCK}/__test/tasks-seed`);
    await page.reload();
    await expect(tab).toHaveAccessibleName("To-dos, 3 to-dos are still open");
    await tab.click();
    await page.getByRole("checkbox", { name: "Call Mum" }).click();
    await expect(tab).toHaveAccessibleName("To-dos, 2 to-dos are still open");
    // an earlier day's tab is about that day
    await page.getByRole("button", { name: /Fri 20/ }).click();
    await expect(tab).toHaveAccessibleName("To-dos");
  });

  test("a section that can't load says so in its tab", async ({ signedIn: page }) => {
    await page.route("**/api/v1/sleep/stats*", (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto("/analytics?tab=sleep");
    await expect(page.getByRole("tabpanel", { name: "Sleep" })).toContainText("Couldn’t load this. Check your connection and refresh.");
  });

  test("the habit figures sit beside every tab on a laptop, and only under Habits on a phone", async ({ signedIn: page }) => {
    await openToday(page, "water");
    await expect(ring(page)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(ring(page)).toBeHidden();
    await openTab(page, "habits");
    await expect(ring(page)).toBeVisible();
  });
});
