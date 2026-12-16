import type { Locator, Page } from "@playwright/test";
import { alert, checkbox, expect, openToday, test } from "./support/test";

const MORNING = ["Wake up at 6:30", "Drink 2 glasses of water", "20-minute workout", "Meditate for 10 minutes"];

// the names in one group's card, top to bottom
const groupCard = (page: Page, group: string) =>
  page.locator("div").filter({ has: page.getByRole("heading", { name: group, exact: true }) }).filter({ has: page.getByRole("list") }).last();
const namesIn = (card: Locator) => card.getByRole("listitem").locator("p.font-medium").allInnerTexts();
const handle = (page: Page, habit: string) => page.getByRole("button", { name: `Reorder ${habit}` });

async function openHabits(page: Page) {
  await page.goto("/habits");
  await expect(handle(page, MORNING[0]!)).toBeVisible();
}

/** Drags a row by its handle onto another row, with small mouse steps so the drag registers. */
async function drag(page: Page, from: string, onto: string) {
  const a = (await handle(page, from).boundingBox())!;
  const b = (await handle(page, onto).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 10, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + (b.y > a.y ? 5 : -5), { steps: 15 });
  await page.mouse.up();
}

test.describe("putting habits in your own order", () => {
  test("dragging a habit moves it, and the order is saved and used on Today", async ({ signedIn: page }) => {
    await openHabits(page);
    const morning = groupCard(page, "Morning");
    expect(await namesIn(morning)).toEqual(MORNING);

    await drag(page, "Meditate for 10 minutes", "Wake up at 6:30");
    const moved = ["Meditate for 10 minutes", "Wake up at 6:30", "Drink 2 glasses of water", "20-minute workout"];
    await expect.poll(() => namesIn(morning)).toEqual(moved);

    await page.reload();
    await expect(handle(page, MORNING[0]!)).toBeVisible();
    expect(await namesIn(groupCard(page, "Morning"))).toEqual(moved);

    // Today lists the Morning habits in the same order
    await openToday(page);
    const top = async (habit: string) => (await checkbox(page, habit).boundingBox())!.y;
    expect(await top("Meditate for 10 minutes")).toBeLessThan(await top("Wake up at 6:30"));
  });

  test("the keyboard can move a habit too", async ({ signedIn: page }) => {
    await openHabits(page);
    await handle(page, "Wake up at 6:30").focus();
    // a person's pace: each key waits for the row to move
    for (const key of ["Space", "ArrowDown", "ArrowDown", "Space"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(250);
    }
    await expect.poll(() => namesIn(groupCard(page, "Morning"))).toEqual(["Drink 2 glasses of water", "20-minute workout", "Wake up at 6:30", "Meditate for 10 minutes"]);
  });

  test("other groups keep their order", async ({ signedIn: page }) => {
    await openHabits(page);
    await drag(page, "Meditate for 10 minutes", "Wake up at 6:30");
    await expect.poll(() => namesIn(groupCard(page, "Morning"))).toContain("Meditate for 10 minutes");
    expect(await namesIn(groupCard(page, "Evening"))).toEqual(["Write a journal entry", "No screens after 10 PM"]);
    expect(await namesIn(groupCard(page, "Afternoon"))).toEqual(["Read 20 pages", "Two-hour deep work block"]);
  });

  test("if saving fails, the old order comes back and the user is told", async ({ signedIn: page, mock }) => {
    await openHabits(page);
    await mock.configure({ failNext: [{ method: "PUT", match: "/habits/order" }] });
    await drag(page, "Meditate for 10 minutes", "Wake up at 6:30");
    await expect(alert(page)).toContainText("Couldn’t save the new order");
    await expect.poll(() => namesIn(groupCard(page, "Morning"))).toEqual(MORNING);
  });
});
