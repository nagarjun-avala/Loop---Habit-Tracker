import type { Page } from "@playwright/test";
import { expect, GOOD_TOKEN, openToday, ring, test } from "./support/test";

// The stand-in API's today is Sunday 22 November 2026. The seed shares "Morning walk" with Ravi and "Gym" with Meera,
// leaves an unused link on "Read 20 pages", and holds an invite from Kiran.
const MOCK = "http://localhost:4000";
const seed = (page: Page, data = {}) => page.request.post(`${MOCK}/__test/shared-seed`, { data });
const row = (page: Page, habit: string) => page.getByRole("listitem").filter({ hasText: habit });
const INVITE = `/join?token=${GOOD_TOKEN}`;

test.describe("sharing a habit", () => {
  test("Today shows how a friend is doing, and doing it too grows the streak together", async ({ signedIn: page }) => {
    await seed(page);
    await openToday(page);
    const walk = row(page, "Morning walk");
    await expect(walk.getByRole("link", { name: "Ravi has done it 8 days together" })).toBeVisible();
    await expect(row(page, "Gym").getByRole("link", { name: "Meera has 1 of 3 this week 3 weeks together" })).toBeVisible();
    await walk.getByRole("checkbox").click();
    await expect(walk.getByText("9 days together")).toBeVisible();
    // a past day shows that day
    await page.getByRole("button", { name: /Sat/ }).first().click();
    await expect(page.getByText("Editing a past day")).toBeVisible();
    await expect(walk.getByRole("link", { name: "Ravi did it 8 days together" })).toBeVisible();
  });

  test("what a friend did meanwhile shows on coming back to the page", async ({ signedIn: page }) => {
    await page.clock.install();
    await seed(page);
    await openToday(page);
    await expect(page.getByText("Ravi has done it")).toBeVisible();
    await page.request.post(`${MOCK}/__test/reset`);
    const { token } = await (await page.request.post(`${MOCK}/__test/session`)).json();
    await page.context().addCookies([{ name: "loop_session", value: token, url: "http://localhost:3000" }]);
    await page.clock.fastForward(10_000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText("Ravi has done it")).toHaveCount(0);
  });

  test("the history page compares both friends day by day, and stopping ends it", async ({ signedIn: page }) => {
    await seed(page);
    await openToday(page);
    await row(page, "Morning walk").getByRole("link", { name: /Ravi/ }).click();
    const panel = page.getByRole("region", { name: "With Ravi" });
    await expect(panel.getByText("8 days").first()).toBeVisible();
    await expect(panel.getByText("12 of 14")).toBeVisible();
    await expect(panel.getByText("Ravi has done today’s. Do yours to make it 9 days.")).toBeVisible();
    const ravi = panel.getByRole("row", { name: /^Ravi/ });
    await expect(ravi.getByText("Missed")).toHaveCount(1);
    await expect(ravi.getByText("Day off (streak holds)")).toHaveCount(1);
    await expect(ravi.getByText("Done")).toHaveCount(13);

    await panel.getByRole("button", { name: "Stop sharing Morning walk with Ravi" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop sharing" }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Morning walk" })).toBeVisible();
  });

  test("an invite link is made, copied, listed in Settings and cancelled", async ({ signedIn: page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await seed(page, { invite: false });
    await page.goto("/habits");
    await page.getByRole("button", { name: "Share Read 20 pages with a friend" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Each other’s name")).toBeVisible();
    await dialog.getByRole("button", { name: "Create invite link" }).click();
    await expect(dialog.getByRole("heading", { name: "Send this to your friend" })).toBeVisible();
    await dialog.getByRole("button", { name: "Copy" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Link copied.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^http:\/\/localhost:3000\/join\?token=[0-9a-f]{48}$/);
    await dialog.getByRole("button", { name: "Done" }).click();

    await page.goto("/settings");
    const list = page.getByRole("list", { name: "Shared habits" });
    await expect(list.getByRole("listitem")).toHaveCount(3);
    await list.getByRole("button", { name: "Cancel the invite to Read 20 pages" }).click();
    await expect(list.getByRole("listitem")).toHaveCount(2);
  });

  test("a name is asked for once, and an unverified email has to be verified first", async ({ signedIn: page }) => {
    await seed(page, { noName: true, invite: false });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Share a habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit").selectOption({ label: "Read 20 pages" });
    await dialog.getByRole("button", { name: "Create invite link" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Add your name, so your friend knows who you are.");
    await dialog.getByLabel(/Your name/).fill("Asha");
    await dialog.getByRole("button", { name: "Create invite link" }).click();
    await expect(dialog.getByRole("heading", { name: "Send this to your friend" })).toBeVisible();

    await seed(page, { unverified: true });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Share a habit" }).click();
    await expect(dialog.getByRole("heading", { name: "Verify your email first" })).toBeVisible();
    await dialog.getByRole("button", { name: "Resend email" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Sent. Check your inbox.");
  });

  test("deleting a shared habit says it ends sharing", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto("/habits");
    await expect(page.getByRole("link", { name: "Morning walk is shared with Ravi" })).toBeVisible();
    await page.getByRole("button", { name: "Delete Morning walk" }).click();
    await expect(page.getByRole("dialog").getByText("It also stops sharing it with Ravi, who keeps their own.")).toBeVisible();
  });
});

test.describe("joining a friend’s habit", () => {
  test("signed in: join with a new habit at your own time", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto(INVITE);
    await expect(page.getByRole("heading", { name: "Kiran invited you to share a habit" })).toBeVisible();
    await page.getByLabel("Your time (optional)").fill("06:45");
    await page.getByRole("button", { name: "Join Kiran" }).click();
    await expect(page.getByRole("heading", { name: "You and Kiran are sharing Stretch for 5 minutes" })).toBeVisible();
    await page.getByRole("link", { name: "Go to Today" }).click();
    const mine = row(page, "Stretch for 5 minutes");
    await expect(mine.getByText("6:45 AM")).toBeVisible();
    await expect(mine.getByText("Kiran hasn’t done it yet")).toBeVisible();
    // the link worked once
    await page.goto(INVITE);
    await expect(page.getByRole("heading", { name: "This invite doesn’t work" })).toBeVisible();
  });

  test("signed in: link a habit you already have", async ({ signedIn: page }) => {
    await seed(page);
    await page.goto(INVITE);
    await page.getByRole("radio", { name: /Use a habit I have/ }).check();
    const pick = page.getByLabel("Your habit");
    // not the one already shared, nor the ones counted in weeks
    await expect(pick.getByRole("option", { name: "Morning walk" })).toHaveCount(0);
    await expect(pick.getByRole("option", { name: "Gym" })).toHaveCount(0);
    await pick.selectOption({ label: "Meditate for 10 minutes" });
    await page.getByRole("button", { name: "Join Kiran" }).click();
    await expect(page.getByRole("heading", { name: "You and Kiran are sharing Meditate for 10 minutes" })).toBeVisible();
  });

  test("a new person signs up, verifies their email and comes back to the invite each time", async ({ page }) => {
    await seed(page);
    await page.goto(INVITE);
    await page.getByRole("link", { name: "Create a free account" }).click();
    await page.getByLabel("Email").fill("new@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.getByRole("heading", { name: "One more step: verify your email" })).toBeVisible();
    await page.goto(`/verify-email?token=${GOOD_TOKEN}`);
    await page.getByRole("link", { name: "Back to your invite" }).click();
    await expect(page.getByRole("radio", { name: /Use a habit I have/ })).toBeDisabled();
    await page.getByRole("button", { name: "Join Kiran" }).click();
    await expect(page.getByText("Add your name, so Kiran knows it’s you.")).toBeVisible();
    await page.getByLabel(/Your name/).fill("Dev");
    await page.getByRole("button", { name: "Join Kiran" }).click();
    await expect(page.getByRole("heading", { name: /You and Kiran are sharing/ })).toBeVisible();
  });

  test("logging in returns to the invite, and Not now lets it go", async ({ page }) => {
    await seed(page);
    await page.goto(INVITE);
    await page.getByRole("link", { name: "Log in" }).click();
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Join Kiran" })).toBeVisible();
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(ring(page)).toBeVisible();
    await page.goto("/login");
    await expect(ring(page)).toBeVisible();
  });

  test("a link that was used or cancelled says so", async ({ page }) => {
    await page.goto("/join?token=nope");
    await expect(page.getByRole("heading", { name: "This invite doesn’t work" })).toBeVisible();
    await expect(page.getByText(/Ask your friend for a new link/)).toBeVisible();
  });
});
