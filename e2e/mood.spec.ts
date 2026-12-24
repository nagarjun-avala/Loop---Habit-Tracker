import { expect, openToday, test } from "./support/test";
import type { APIRequestContext, Page } from "@playwright/test";

const MOCK = "http://localhost:4000";
const seedAll = async (request: APIRequestContext, mood: object = {}) => {
  await request.post(`${MOCK}/__test/habits-seed`);
  await request.post(`${MOCK}/__test/sleep-seed`);
  await request.post(`${MOCK}/__test/mood-seed`, { data: mood });
};
const card = (page: Page) => page.getByTestId("mood-card");
const faces = (page: Page) => card(page).getByRole("group");
const moods = (page: Page) => card(page).getByRole("list", { name: "Moods logged" }).getByRole("listitem");

test.describe("mood on Today", () => {
  test("one tap saves a mood, and a second tap right away corrects it", async ({ signedIn: page }) => {
    await openToday(page, "mood");
    await expect(faces(page)).toHaveAccessibleName("How are you feeling?");
    await faces(page).getByRole("button", { name: "Good" }).click();
    await expect(card(page).getByText("Saved")).toBeVisible();
    await expect(moods(page)).toHaveCount(1);
    await expect(faces(page).getByRole("button", { name: "Good" })).toHaveAttribute("aria-pressed", "true");

    await faces(page).getByRole("button", { name: "Great" }).click();
    await expect(moods(page)).toHaveCount(1);
    await expect(moods(page)).toContainText("Great");

    // after a reload it's a new check-in, and the day is the average
    await page.reload();
    await expect(card(page).getByText("Day so far: Great")).toBeVisible();
    await expect(faces(page)).toHaveAccessibleName("How are you feeling now?");
    await faces(page).getByRole("button", { name: "Okay" }).click();
    await expect(moods(page)).toHaveCount(2);
    await page.reload();
    await expect(card(page).getByText("Day so far: Good")).toBeVisible();
    await moods(page).first().getByRole("button", { name: /^Remove Okay/ }).click();
    await expect(moods(page)).toHaveCount(1);
  });

  test("two minutes later, another tap is a new check-in", async ({ signedIn: page }) => {
    await page.clock.install();
    await openToday(page, "mood");
    await faces(page).getByRole("button", { name: "Low" }).click();
    await expect(card(page).getByText("Saved")).toBeVisible();
    await page.clock.fastForward("02:01");
    await expect(card(page).getByText("Day so far: Low")).toBeVisible();
    await faces(page).getByRole("button", { name: "Good" }).click();
    await expect(moods(page)).toHaveCount(2);
  });

  test("a mood can say what it's about, with a note", async ({ signedIn: page }) => {
    await openToday(page, "mood");
    await faces(page).getByRole("button", { name: "Good" }).click();
    await card(page).getByRole("button", { name: "Add what it’s about" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Never shown to other people.")).toBeVisible();
    for (const t of ["Family", "Exercise", "Food", "Weather", "Time alone"]) await dialog.getByRole("button", { name: t }).click();
    await expect(dialog.getByRole("button", { name: "Work" })).toBeDisabled(); // five at most
    for (const t of ["Food", "Weather", "Time alone"]) await dialog.getByRole("button", { name: t }).click();
    await dialog.getByLabel("Note").fill("Long call with Mum");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(moods(page)).toContainText("Family, Exercise · “Long call with Mum”");

    // reopening shows what was saved
    await moods(page).getByRole("button", { name: /^Change Good/ }).click();
    await expect(dialog.getByRole("button", { name: "Family" })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByLabel("Note")).toHaveValue("Long call with Mum");
  });

  test("a failed save says so and changes nothing", async ({ signedIn: page, mock }) => {
    await openToday(page, "mood");
    await expect(faces(page)).toBeVisible();
    await mock.configure({ failNext: [{ method: "POST", match: "/mood/entries" }] });
    await faces(page).getByRole("button", { name: "Good" }).click();
    await expect(faces(page).getByRole("button", { name: "Good" })).toHaveAttribute("aria-pressed", "false");
    await expect(moods(page)).toHaveCount(0);
    await faces(page).getByRole("button", { name: "Good" }).click();
    await expect(moods(page)).toHaveCount(1);
  });

  test("the day stops at 5 check-ins", async ({ signedIn: page }) => {
    await openToday(page, "mood");
    for (let i = 1; i <= 5; i++) {
      await faces(page).getByRole("button", { name: i % 2 ? "Good" : "Okay" }).click();
      await expect(moods(page)).toHaveCount(i);
      await page.reload();
      await expect(moods(page)).toHaveCount(i);
    }
    await expect(faces(page)).toHaveCount(0);
    await expect(card(page).getByText("5 of 5 check-ins")).toBeVisible();
  });

  test("yesterday can be filled in", async ({ signedIn: page }) => {
    await openToday(page, "mood");
    await page.getByRole("button", { name: /21/ }).first().click();
    await expect(faces(page)).toHaveAccessibleName("How did you feel?");
    await faces(page).getByRole("button", { name: "Low" }).click();
    await expect(moods(page)).toContainText("Added later");
    await page.getByRole("button", { name: "Back to today" }).click();
    await expect(faces(page)).toHaveAccessibleName("How are you feeling?");
  });

  test("a low week adds a line about talking to someone", async ({ signedIn: page, request }) => {
    await openToday(page, "mood");
    await expect(card(page).getByText("Talking to someone can help")).toHaveCount(0);
    await seedAll(request, { days: 10, low: true });
    await page.reload();
    await expect(card(page).getByText("Talking to someone can help")).toBeVisible();
    await expect(card(page).getByRole("link", { name: "14416" })).toHaveAttribute("href", "tel:14416");
  });
});

test.describe("mood in Settings and Analytics", () => {
  test("the switch hides mood and brings it back with nothing lost", async ({ signedIn: page, request }) => {
    await seedAll(request);
    await page.goto("/settings");
    const toggle = page.getByRole("switch", { name: "Show mood on Today and Analytics" });
    await expect(toggle).toBeChecked();
    const saved = page.waitForResponse((r) => r.url().endsWith("/me") && r.request().method() === "PATCH");
    await toggle.click();
    await saved;
    await openToday(page);
    await expect(page.getByRole("tab", { name: "Mood" })).toHaveCount(0);
    // an old link to the tab that is gone lands on the first one
    await page.goto("/analytics?tab=mood");
    await expect(page.getByRole("tab", { name: "Habits" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "Mood" })).toHaveCount(0);
    await page.goto("/settings");
    const back = page.waitForResponse((r) => r.url().endsWith("/me") && r.request().method() === "PATCH");
    await toggle.click();
    await back;
    await page.goto("/analytics?tab=mood");
    await expect(page.getByRole("region", { name: "Mood", exact: true })).toBeVisible();
  });

  test("Analytics says where to start until a mood is logged", async ({ signedIn: page }) => {
    await page.goto("/analytics?tab=mood");
    await page.getByRole("link", { name: "Log a mood" }).click();
    await expect(faces(page)).toBeVisible();
  });

  test("habits linked with mood are listed, and the rest are called unclear", async ({ signedIn: page, request }) => {
    await seedAll(request);
    await page.goto("/analytics?tab=mood");
    const mood = page.getByRole("region", { name: "Mood", exact: true });
    const linked = mood.getByRole("list", { name: "Habits linked with your mood" });
    await expect(linked.getByRole("link", { name: "Push-ups" })).toBeVisible();
    await expect(mood.getByText(/^No clear link: .*Read 20 pages/)).toBeVisible();
    await expect(mood.getByText("one may not cause the other")).toBeVisible();
    await expect(mood.getByText("Sleep and mood")).toBeVisible();
    await expect(mood.getByRole("list", { name: "Mood by weekday" }).getByRole("listitem")).toHaveCount(7);
    // the comparison doesn't change with the range
    const before = await linked.innerText();
    const range = mood.getByRole("radiogroup", { name: "Mood range" });
    for (const [name, title] of [["7 days", "Mood each day"], ["90 days", "Mood each day"], ["Year", "Mood each week"]] as const) {
      await range.getByRole("radio", { name }).click();
      await expect(mood.getByRole("heading", { name: title })).toBeVisible();
      await expect(range.getByRole("radio", { name })).toHaveAttribute("aria-checked", "true");
    }
    expect(await linked.innerText()).toBe(before);
  });

  test("early on it shows how many days are still needed", async ({ signedIn: page, request }) => {
    await seedAll(request, { days: 6 });
    await page.goto("/analytics?tab=mood");
    const mood = page.getByRole("region", { name: "Mood", exact: true });
    await expect(mood.getByText("Since your first mood")).toBeVisible();
    await expect(mood.getByText("It needs at least 7 of each")).toBeVisible();
    await expect(mood.getByRole("list", { name: "Habits waiting for more days" }).getByRole("listitem").first()).toContainText(/\d of 7 days done, \d of 7 missed/);
    await expect(mood.getByText("one may not cause the other")).toHaveCount(0);
  });

  test("a Free account keeps habits and mood, and sees Plus on the year and on sleep", async ({ signedIn: page, request }) => {
    await seedAll(request);
    await request.post(`${MOCK}/__test/billing`, { data: { mode: "free" } });
    await page.goto("/analytics?tab=mood");
    const mood = page.getByRole("region", { name: "Mood", exact: true });
    await expect(mood.getByRole("list", { name: "Habits linked with your mood" })).toBeVisible();
    await expect(mood.getByText("Comes with Loop Plus.")).toBeVisible();
    await mood.getByRole("radio", { name: /Year/ }).click();
    await expect(mood.getByRole("note")).toContainText("A year of moods comes with Loop Plus");
    await expect(mood.getByRole("radio", { name: "30 days" })).toHaveAttribute("aria-checked", "true");
  });
});
