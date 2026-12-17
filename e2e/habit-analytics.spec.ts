import { expect, test } from "./support/test";

const MOCK = "http://localhost:4000";

test.describe("habit analytics", () => {
  test("the Habits card shows the range's trend, movers and patterns, and By habit follows the range", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/habits-seed`);
    await request.post(`${MOCK}/__test/water-seed`);
    await page.goto("/analytics");

    const range = page.getByRole("radiogroup", { name: "Habits range" });
    await expect(range.getByRole("radio", { name: "30 days" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("img", { name: /Completion each day, averaging \d+%/ })).toBeVisible();
    await expect(page.getByRole("list", { name: "Improving" }).getByRole("listitem").first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Slipping" }).getByRole("listitem").first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Completion by weekday" }).getByRole("listitem")).toHaveCount(7);
    await expect(page.getByRole("list", { name: "Completion by time of day" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "Habits on water goal days" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Count habits" })).toContainText("Push-ups");
    await expect(page.getByText(/Goal hit \d+ of \d+ days/)).toBeVisible();
    await expect(page.getByText("Completion over the last 30 days, longest streaks first")).toBeVisible();

    // longer ranges go weekly, and By habit follows
    await range.getByRole("radio", { name: "Year" }).click();
    await expect(page.getByRole("img", { name: /Completion each week/ })).toBeVisible();
    await expect(page.getByText("Completion over the last year, longest streaks first")).toBeVisible();

    // a week: too short to compare weekdays
    await range.getByRole("radio", { name: "7 days" }).click();
    await expect(page.getByText("Shows once each weekday has come round twice.")).toBeVisible();
  });

  test("a failed load says so and the rest of the page still works", async ({ signedIn: page, mock }) => {
    // twice: in development React runs the fetch twice and keeps the second
    const fail = { method: "GET", match: "/analytics/habits" };
    await mock.configure({ failNext: [fail, fail] });
    await page.goto("/analytics");
    await expect(page.getByText("Couldn’t load habit analytics. Check your connection and refresh.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "By habit" })).toBeVisible();
  });
});
