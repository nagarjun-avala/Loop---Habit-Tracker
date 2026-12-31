import { GOOD_TOKEN, expect, openToday, test } from "./support/test";
import type { APIRequestContext, Page } from "@playwright/test";

const MOCK = "http://localhost:4000";
const seed = (request: APIRequestContext, data: object = {}) => request.post(`${MOCK}/__test/review-seed`, { data });
const main = (page: Page) => page.getByRole("main");
const yourWeek = (page: Page) => page.getByRole("region", { name: "Your week" });

test.describe("the weekly review page", () => {
  test("sums up last week: figures, highlights and each area", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/review");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("9 – 15 November");

    const figures = page.getByRole("list", { name: "The week in figures" }).getByRole("listitem");
    await expect(figures).toHaveText([/Habits80%\+6 pts · \d+ of \d+ done/, /Sleep7h 39m\+25m a day/, /Water2\.34 L−0\.12 L a day/, /MoodGood\+0\.3 · 3\.8 out of 5/, /To-dos14 done\+3 · 2 still open/, /Spent₹7,420−14% · ₹5,000 in/]);

    await expect(page.getByRole("list", { name: "Went well" }).getByRole("listitem")).toHaveText([
      "Read 20 pages, every day7 of 7 days, up from 4 the week before",
      "25m more sleep a day7h 39m on average, your goal is 8h",
      "Spent ₹1,230 less₹7,420, down 14% on the week before",
    ]);
    await expect(page.getByRole("list", { name: "Keep an eye on" }).getByRole("listitem")).toHaveText([
      "Meditate for 10 minutes slipped3 of 7 days, down from 6 the week before",
      "Water goal missed on 3 daysWed, Sat and Sun were under 2.5 L",
      "2 to-dos are still openBook dentist (Fri), Renew bike insurance (Sun)",
    ]);

    const habits = page.getByRole("region", { name: "Habits" });
    await expect(habits).toContainText("2 perfect days: Tuesday and Friday");
    await expect(habits.getByRole("row", { name: /Meditate for 10 minutes/ }).getByRole("cell")).toHaveText(["Done", "Done", "Missed", "Missed", "Done", "Missed", "Missed", "3/7"]);
    await expect(page.getByRole("region", { name: "Sleep" }).getByRole("listitem").first()).toContainText("Monday: 7h 10m");
    await expect(page.getByRole("region", { name: "Money" })).toContainText("Saturday cost the most: ₹2,640.");
    await expect(page.getByRole("list", { name: "Where it went" }).getByRole("listitem")).toHaveText([/Groceries₹2,310/, /Food and dining₹1,960/, /Shopping₹1,870/, /Transport₹760/, /Everything else₹520/]);
  });

  test("arrows move between weeks, and stop at the current one", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/analytics");
    await page.getByRole("link", { name: "Look back at your last week" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("9 – 15 November");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Analytics" })).toHaveAttribute("aria-current", "page");

    await page.getByRole("link", { name: "The week after" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("16 – 22 November");
    await expect(main(page).getByText("Weekly review · so far")).toBeVisible();
    await expect(page.getByRole("link", { name: "The week after" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "The week in figures" }).getByRole("listitem")).toHaveCount(1); // only habits so far

    await page.goBack();
    await page.getByRole("link", { name: "The week before" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 – 8 November");
    await expect(page.getByRole("heading", { name: "Nothing logged this week" })).toBeVisible();
    await expect(page.getByLabel("One focus for this week")).toHaveCount(0);
  });

  test("a task still open can be ticked off, and unticked, right there", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/review");
    const tasks = page.getByRole("region", { name: "To-dos" });
    const dentist = tasks.getByRole("checkbox", { name: "Book dentist" });
    await expect(dentist).not.toBeChecked();
    await dentist.click();
    await expect(dentist).toBeChecked();
    await expect(page.getByText("1 to-do is still open")).toBeVisible();
    await dentist.click();
    await expect(dentist).not.toBeChecked();
    await expect(page.getByText("2 to-dos are still open")).toBeVisible();
  });

  test("a week that can’t load says so", async ({ signedIn: page }) => {
    await page.route("**/api/v1/review", (route) => route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "Something went wrong" } } }));
    await page.goto("/review");
    await expect(page.getByRole("heading", { name: "Couldn’t load your review" })).toBeVisible();
  });

  test("mood is left out when it’s turned off", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/settings");
    const saved = page.waitForResponse((r) => r.url().endsWith("/me") && r.request().method() === "PATCH");
    await page.getByRole("switch", { name: "Show mood on Today and Analytics" }).click();
    await saved;
    await page.goto("/review");
    await expect(page.getByRole("region", { name: "Sleep" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Mood" })).toHaveCount(0);
  });
});

test.describe("the week’s focus", () => {
  test("is written in the review, shows on Today, and can be cleared", async ({ signedIn: page, request, mock }) => {
    await seed(request, { focus: "Read before bed" });
    await page.goto("/review");
    await expect(page.getByText("Last week you wrote: “Read before bed”")).toBeVisible();
    const box = page.getByLabel("One focus for this week");
    const save = page.getByRole("button", { name: "Save" });
    await expect(save).toBeDisabled();
    await box.fill("Meditate right after brushing");

    await mock.configure({ failNext: [{ method: "PUT", match: "/review/2026-11-16" }] });
    await save.click();
    await expect(main(page).getByRole("alert")).toBeVisible();
    await expect(box).toHaveValue("Meditate right after brushing"); // what was typed stays
    await save.click();
    await expect(page.getByText("Saved. It’s on Today until Sunday.")).toBeVisible();

    await openToday(page);
    const focus = page.getByRole("region", { name: "This week’s focus" });
    await expect(focus).toContainText("Meditate right after brushing");
    await focus.getByRole("link", { name: "Edit in your weekly review" }).click();
    await expect(page.getByLabel("One focus for this week")).toHaveValue("Meditate right after brushing");
    await page.getByLabel("One focus for this week").fill("");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Removed from Today.")).toBeVisible();
    await openToday(page);
    await expect(focus).toHaveCount(0);
  });
});

test.describe("“Your week” on Today", () => {
  test("shows last week in short, and goes once the review is opened", async ({ signedIn: page, request }) => {
    await seed(request);
    await openToday(page);
    await expect(yourWeek(page)).toContainText("9 – 15 November is ready to look back on.");
    await expect(yourWeek(page)).toContainText("80%+6 pts");
    await expect(yourWeek(page)).toContainText("7h 39m+25m");
    const seen = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().endsWith("/review/2026-11-09"));
    await yourWeek(page).getByRole("link", { name: "Open review" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("9 – 15 November");
    await seen;
    await openToday(page);
    await expect(yourWeek(page)).toHaveCount(0);
  });

  test("can be closed, stays closed, and comes back if that didn’t save", async ({ signedIn: page, request, mock }) => {
    await seed(request);
    await openToday(page);
    await mock.configure({ failNext: [{ method: "PUT", match: "/review/" }] });
    await yourWeek(page).getByRole("button", { name: "Close your week" }).click();
    await expect(page.getByText("Couldn’t save that. Check your connection.")).toBeVisible();
    await expect(yourWeek(page)).toBeVisible();
    const seen = page.waitForResponse((r) => r.request().method() === "PUT");
    await yourWeek(page).getByRole("button", { name: "Close your week" }).click();
    await expect(yourWeek(page)).toHaveCount(0);
    await seen;
    await page.reload();
    await expect(page.getByRole("heading", { name: "Today’s habits" })).toBeVisible();
    await expect(yourWeek(page)).toHaveCount(0);
  });
});

test.describe("weekly review settings", () => {
  test("the Today card can be turned off, and the email turned on", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/settings");
    const email = page.getByRole("switch", { name: "Email me the weekly review" });
    await expect(email).not.toBeChecked();
    await expect(page.getByText("Mondays at 8:00 AM. Money and moods are never in the email.")).toBeVisible();
    const saved = page.waitForResponse((r) => r.url().endsWith("/me") && r.request().method() === "PATCH");
    await email.click();
    await page.getByRole("switch", { name: "Show the weekly review on Today" }).click();
    await saved;
    await page.reload();
    await expect(email).toBeChecked();
    await openToday(page);
    await expect(yourWeek(page)).toHaveCount(0);
  });

  test("the email’s stop link works without signing in", async ({ page }) => {
    await page.goto(`/unsubscribe?list=weekly&token=${GOOD_TOKEN}`);
    await expect(page.getByText("We won’t email you the weekly review any more.")).toBeVisible();
    await page.goto("/unsubscribe?list=weekly&token=forged-token-0000000000000");
    await expect(page.getByText("You can also turn it off in Settings, in the Weekly review section.")).toBeVisible();
  });
});
