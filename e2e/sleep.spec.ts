import { expect, openToday, test } from "./support/test";

const MOCK = "http://localhost:4000";

test.describe("sleep", () => {
  test("sleep is logged as a time range or as hours, naps included", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByText("No sleep logged yet")).toBeVisible();

    await page.getByRole("button", { name: "Log sleep" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Fell asleep").fill("23:15");
    await dialog.getByLabel("Woke up").fill("06:45");
    await expect(dialog).toContainText("7 h 30 m, crosses midnight");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    const sleeps = page.getByRole("list", { name: "Sleeps logged" });
    await expect(sleeps.getByRole("listitem")).toHaveCount(1);
    await expect(page.getByText("94% of your goal")).toBeVisible(); // 450 of 480

    // the next one defaults to a nap
    await page.getByRole("button", { name: "Log sleep" }).click();
    await dialog.getByRole("radiogroup", { name: "How to log it" }).getByRole("radio", { name: "Duration" }).click();
    await expect(dialog.getByRole("radiogroup", { name: "Type" }).getByRole("radio", { name: "Nap" })).toHaveAttribute("aria-checked", "true");
    await dialog.getByLabel("Minutes").fill("45");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(sleeps.getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("Goal met")).toBeVisible();

    // kept after a reload, and removable
    await page.reload();
    await expect(sleeps.getByRole("listitem")).toHaveCount(2);
    await sleeps.getByRole("button", { name: "Remove nap, 45m" }).click();
    await expect(sleeps.getByRole("listitem")).toHaveCount(1);
  });

  test("overlapping sleeps are refused, and the day stops at 4 sleeps", async ({ signedIn: page }) => {
    await openToday(page);
    const dialog = page.getByRole("dialog");
    const log = async (start: string, end: string) => {
      await page.getByRole("button", { name: "Log sleep" }).click();
      await dialog.getByLabel("Fell asleep").fill(start);
      await dialog.getByLabel("Woke up").fill(end);
      await dialog.getByRole("button", { name: "Save" }).click();
    };
    await log("23:40", "03:10");
    await log("02:00", "05:00");
    await expect(dialog.getByRole("alert")).toContainText("overlaps another sleep");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await log("04:00", "07:30");
    await log("13:30", "14:10");
    await log("15:00", "15:20");
    await expect(page.getByRole("list", { name: "Sleeps logged" }).getByRole("listitem")).toHaveCount(4);
    await expect(page.getByRole("button", { name: "Log sleep" })).toBeDisabled();
    await expect(page.getByText("4 sleeps logged today. Change one to fix it.")).toBeVisible();
  });

  test("a sleep can be changed from hours to a range", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Log sleep" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radiogroup", { name: "How to log it" }).getByRole("radio", { name: "Duration" }).click();
    await dialog.getByLabel("Hours").fill("6");
    await dialog.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Change night, 6h" }).click();
    await dialog.getByRole("radiogroup", { name: "How to log it" }).getByRole("radio", { name: "Time range" }).click();
    await dialog.getByLabel("Fell asleep").fill("22:30");
    await dialog.getByLabel("Woke up").fill("06:30");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("button", { name: "Change night, 8h" })).toBeVisible();
    await expect(page.getByText("Goal met")).toBeVisible();
  });

  test("the goal can be set in Settings", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Sleep goal" })).toBeVisible();
    await page.getByRole("radiogroup", { name: "Sleep goal" }).getByRole("radio", { name: "My own" }).click();
    await page.getByLabel("Hours", { exact: true }).fill("7");
    await page.getByLabel("Minutes", { exact: true }).fill("10");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Use 15-minute steps, like 7 h 30 m.")).toBeVisible();
    await page.getByLabel("Minutes", { exact: true }).fill("30");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await openToday(page);
    await expect(page.getByText("Goal 7h 30m")).toBeVisible();
  });

  test("analytics shows the sleep chart, average and goal days once sleep is logged", async ({ signedIn: page, request }) => {
    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: "By habit" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sleep", exact: true })).toHaveCount(0);

    await request.post(`${MOCK}/__test/sleep-seed`);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sleep", exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "Sleep per day" })).toBeVisible();
    await expect(page.getByText(/\d+ of 29 days/)).toBeVisible();
    await expect(page.getByText("Usual bedtime")).toBeVisible();
    await expect(page.getByText("Sleep debt, 7 days")).toBeVisible();

    await page.getByRole("radiogroup", { name: "Sleep range" }).getByRole("radio", { name: "Year" }).click();
    await expect(page.getByRole("img", { name: "Sleep per week" })).toBeVisible();
  });
});
