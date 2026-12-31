import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { checkbox, expect, openToday, test } from "./support/test";

// Timed habits: "Read" (20 min) and "Practise guitar" (30 min, 12 already done), from the stand-in API's timed-seed.
const MOCK = "http://localhost:4000";
const row = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name });
const card = (page: Page) => page.getByRole("region", { name: "Timer" });

/** Moves the page's clock and the stand-in API's on together. */
async function pass(page: Page, request: APIRequestContext, seconds: number) {
  await request.post(`${MOCK}/__test/advance`, { data: { seconds } });
  await page.clock.fastForward(seconds * 1000);
}

/** Presses a timer's button and waits until the stand-in API has it: the clock must not jump on before that. */
async function press(page: Page, button: Locator) {
  const saved = page.waitForResponse((r) => r.url().includes("/timer/") && r.request().method() === "PUT");
  await button.click();
  await saved;
}

test.describe("habit timer", () => {
  test.beforeEach(async ({ page, request }) => {
    await request.post(`${MOCK}/__test/timed-seed`);
    await page.clock.install({ time: new Date("2026-11-22T14:00:00+05:30") });
  });

  test("a habit is set up with Time it, and the minutes are checked", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Stretch");
    await dialog.getByRole("radio", { name: "Time it" }).click();
    const minutes = dialog.getByLabel("Minutes a day");
    await expect(minutes).toHaveValue("20");
    await dialog.getByRole("button", { name: "45 minutes" }).click();
    await dialog.getByRole("button", { name: "More minutes" }).click();
    await expect(minutes).toHaveValue("50");
    await minutes.fill("500");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Enter whole minutes from 1 to 480.");
    await minutes.fill("15");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(row(page, "Stretch")).toContainText("Goal 15 min");
    await expect(page.getByRole("button", { name: "Start Stretch" })).toBeVisible();
  });

  test("Start counts down, Pause keeps the minutes, and the habit is ticked when the time is up", async ({ signedIn: page, request }) => {
    await openToday(page);
    await press(page, page.getByRole("button", { name: "Start Read" }));
    await expect(row(page, "Read").getByRole("timer")).toHaveText(/^(20:00|19:5\d) left$/);
    await pass(page, request, 6 * 60);
    await press(page, page.getByRole("button", { name: "Pause Read" }));
    await expect(page.getByLabel("Minutes for Read")).toHaveValue("6");
    await pass(page, request, 10 * 60); // paused: nothing counts
    await page.reload();
    await expect(page.getByLabel("Minutes for Read")).toHaveValue("6");
    await expect(checkbox(page, "Read")).not.toBeChecked();

    await press(page, page.getByRole("button", { name: "Start Read" }));
    await expect(row(page, "Read").getByRole("timer")).toHaveText(/^1[34]:\d\d left$/);
    await pass(page, request, 14 * 60 + 2);
    await expect(card(page)).toContainText("Time’s up: Read");
    await expect(card(page)).toContainText("20 minutes done today");
    await expect(checkbox(page, "Read")).toBeChecked();

    // five more minutes are added to the day, and the tick stays
    await press(page, card(page).getByRole("button", { name: "5 more minutes" }));
    await expect(row(page, "Read").getByRole("timer")).toHaveText(/^(5:00|4:5\d) left$/);
    await expect(checkbox(page, "Read")).toBeChecked();
    await pass(page, request, 5 * 60 + 2);
    await expect(card(page)).toContainText("25 minutes done today");
    await card(page).getByRole("button", { name: "Dismiss" }).click();
    await expect(card(page)).toHaveCount(0);
  });

  test("starting another habit pauses the first, and Undo goes back to it", async ({ signedIn: page, request }) => {
    await openToday(page);
    await press(page, page.getByRole("button", { name: "Start Read" }));
    await expect(page.getByRole("button", { name: "Pause Read" })).toBeVisible();
    await pass(page, request, 7 * 60);
    await press(page, page.getByRole("button", { name: "Start Practise guitar" }));
    await expect(page.getByText("Read is paused at 7 min.")).toBeVisible();
    await expect(page.getByLabel("Minutes for Read")).toHaveValue("7");
    await expect(row(page, "Practise guitar").getByRole("timer")).toHaveText(/^1[78]:\d\d left$/);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(row(page, "Read").getByRole("timer")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start Practise guitar" })).toBeVisible();
    await page.reload();
    await expect(row(page, "Read").getByRole("timer")).toBeVisible();
  });

  test("the timer goes along to other pages, and the large one pauses, adds minutes and marks done", async ({ signedIn: page, request }) => {
    await openToday(page);
    await press(page, page.getByRole("button", { name: "Start Read" }));
    await expect(page.getByRole("button", { name: "Pause Read" })).toBeVisible();
    await page.getByRole("link", { name: "To-dos" }).first().click();
    await expect(card(page)).toContainText("left");
    await pass(page, request, 5 * 60);
    await card(page).getByRole("button", { name: "Large timer" }).click();
    const dialog = page.getByRole("dialog", { name: "Read" });
    await expect(dialog).toContainText("Ends at 2:20 PM");
    await expect(dialog.getByRole("timer")).toHaveText(/^(15:00|14:5\d)$/);
    await expect(card(page)).toHaveCount(0);
    await dialog.getByRole("button", { name: "5 more minutes" }).click();
    await expect(dialog).toContainText("left of 25 min");
    await dialog.getByRole("button", { name: "Pause" }).click();
    await expect(dialog).toContainText("Your minutes are saved for today.");
    await dialog.getByRole("button", { name: "Resume" }).click();
    await expect(dialog.getByRole("button", { name: "Pause" })).toBeVisible();
    await dialog.getByRole("button", { name: "Mark done" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(card(page)).toHaveCount(0);
    await page.goto("/");
    await expect(checkbox(page, "Read")).toBeChecked();
    await expect(page.getByLabel("Minutes for Read")).toHaveValue("20");
  });

  test("minutes can be typed, today and on a past day, where there is no timer", async ({ signedIn: page }) => {
    await openToday(page);
    const minutes = page.getByLabel("Minutes for Practise guitar");
    await expect(minutes).toHaveValue("12");
    await minutes.fill("30");
    await minutes.press("Enter");
    await expect(checkbox(page, "Practise guitar")).toBeChecked();
    await page.getByRole("button", { name: /Fri 20/ }).click();
    await expect(page.getByRole("button", { name: "Back to today" })).toBeVisible();
    await expect(minutes).toBeVisible();
    await expect(page.getByRole("button", { name: /^Start / })).toHaveCount(0);
    await minutes.fill("1500");
    await minutes.press("Enter");
    await expect(page.getByText("A day has at most 1440 minutes.")).toBeVisible();
  });

  test("a timer that can't be saved goes back to how it was", async ({ signedIn: page, mock }) => {
    await openToday(page);
    await mock.configure({ failNext: [{ method: "PUT", match: "/timer/" }] });
    await press(page, page.getByRole("button", { name: "Start Read" }));
    await expect(page.getByText("Couldn’t update that habit. Try again.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start Read" })).toBeVisible();
  });
});
