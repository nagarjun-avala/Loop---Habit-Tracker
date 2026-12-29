import { expect, openToday, test } from "./support/test";
import type { APIRequestContext, Page } from "@playwright/test";

const MOCK = "http://localhost:4000";
const seed = (request: APIRequestContext, data: object = {}) => request.post(`${MOCK}/__test/period-seed`, { data });
const card = (page: Page) => page.getByTestId("period-card");
const button = (page: Page, name: string | RegExp) => card(page).getByRole("button", { name, exact: true });
const calendarDay = (page: Page, name: RegExp) => card(page).getByRole("group", { name: "Period calendar" }).getByRole("button", { name });

test.describe("turning it on", () => {
  test("it is off at first, asks for a yes, and adds the tabs", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByRole("tab", { name: "Period" })).toHaveCount(0);

    await page.goto("/settings");
    await page.getByRole("switch", { name: "Track my period" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("No one you share habits with can see them.")).toBeVisible();
    await dialog.getByRole("button", { name: "Agree and turn on" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Pick a day, or choose “I don’t remember”.");
    await dialog.getByLabel("When did your last period start?").fill("2026-11-10");
    await dialog.getByLabel("Usual cycle").selectOption("30");
    await dialog.getByRole("button", { name: "Agree and turn on" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("switch", { name: "Track my period" })).toBeChecked();
    await expect(page.getByLabel("My cycle is usually")).toHaveValue("30");

    await openToday(page, "period");
    await expect(card(page).getByText("Around Thu 10 Dec")).toBeVisible();
    await expect(card(page).getByText("An estimate from the cycle length you gave.")).toBeVisible();
  });

  test("closing the dialog leaves it off, and it works without a last date", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("switch", { name: "Track my period" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("switch", { name: "Track my period" })).not.toBeChecked();
    await page.getByRole("switch", { name: "Track my period" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "I don’t remember" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Agree and turn on" }).click();
    await openToday(page, "period");
    await expect(card(page).getByText("No period logged yet")).toBeVisible();
    await page.goto("/analytics?tab=period");
    await expect(page.getByRole("link", { name: "Log a period" })).toBeVisible();
  });
});

test.describe("on Today", () => {
  test("shows when the next one is likely, and logs a period from start to end", async ({ signedIn: page, request }) => {
    await seed(request);
    await openToday(page, "period");
    await expect(card(page).getByText("Around Thu 26 Nov")).toBeVisible();
    await expect(card(page).getByText("In 4 days. Most likely 24 – 28 Nov.")).toBeVisible();
    await expect(card(page).getByText("An estimate from your last 5 cycles, 27 to 29 days long.")).toBeVisible();
    await expect(card(page).getByText("Day 26 of your cycle")).toBeVisible();
    await expect(calendarDay(page, /^Tue 24 Nov, Likely to start/)).toBeDisabled();

    await button(page, "My period started").click();
    await expect(card(page).getByText("Day 1", { exact: true })).toBeVisible();
    await button(page, "Medium").click();
    // quick taps one after the other are all kept
    await button(page, "Cramps").click();
    await button(page, "Tired").click();
    await expect(button(page, "Tired")).toHaveAttribute("aria-pressed", "true");
    await card(page).getByRole("textbox", { name: "Note" }).fill("Stayed home");
    await button(page, "Save note").click();
    await expect(button(page, "Save note")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await page.reload();
    for (const name of ["Medium", "Cramps", "Tired"]) await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
    await expect(card(page).getByRole("textbox", { name: "Note" })).toHaveValue("Stayed home");

    await button(page, "My period ended").click();
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(card(page).getByText("You marked today as the last day.")).toBeVisible();
    await button(page, "It’s still going on").click();
    await expect(button(page, "My period ended")).toBeVisible();
  });

  test("a period that started on another day, and one that ended yesterday", async ({ signedIn: page, request }) => {
    await seed(request);
    await openToday(page, "period");
    await button(page, "It started on another day").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Another day" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Pick a day.");
    await dialog.getByLabel("Date").fill("2026-11-19");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(card(page).getByText("Day 4", { exact: true })).toBeVisible();
    await button(page, "My period ended").click();
    await dialog.getByRole("radio", { name: "Yesterday" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(card(page).getByText("Next period", { exact: true })).toBeVisible();
    await expect(calendarDay(page, /^Sat 21 Nov, Period day/)).toBeVisible();
  });

  test("an earlier day can be fixed from the calendar, and a period removed", async ({ signedIn: page, request }) => {
    await seed(request);
    await openToday(page, "period");
    await calendarDay(page, /^Mon 2 Nov/).click();
    const isPeriod = card(page).getByRole("switch", { name: "Period day" });
    await isPeriod.click();
    await button(page, "Light").click();
    await button(page, "Headache").click();
    await expect(calendarDay(page, /^Mon 2 Nov, Period day, Light/)).toBeVisible();
    await isPeriod.click();
    await expect(calendarDay(page, /^Mon 2 Nov, Something noted/)).toBeVisible();

    await calendarDay(page, /^Sun 1 Nov/).click();
    await button(page, "Remove this period").click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
    await expect(calendarDay(page, /^Sun 1 Nov, Period day/)).toHaveCount(0);
    await button(page, "Go to today").click();
    await expect(card(page).getByText("Later than expected")).toBeVisible();
  });

  test("a day picked in the week above opens that day", async ({ signedIn: page, request }) => {
    await seed(request);
    await openToday(page, "period");
    await page.getByRole("button", { name: /Fri.*20/ }).first().click();
    await expect(card(page).getByText("Fri 20 Nov", { exact: true })).toBeVisible();
    await expect(card(page).getByRole("switch", { name: "Period day" })).toBeVisible();
  });

  test("late, long and never ended", async ({ signedIn: page, request }) => {
    await seed(request, { shift: 10 });
    await openToday(page, "period");
    await expect(card(page).getByText("It was likely around Mon 16 Nov, 6 days ago.")).toBeVisible();

    await seed(request, { now: 8 });
    await page.reload();
    await expect(card(page).getByText(/more than 7 days\. It may help to mention this to a doctor/)).toBeVisible();

    await seed(request, { now: 14 });
    await page.reload();
    await expect(card(page).getByText("When did it end?")).toBeVisible();
    await button(page, "Pick the last day").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Another day" }).click();
    await dialog.getByLabel("Date").fill("2026-11-12");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(card(page).getByText("Next period", { exact: true })).toBeVisible();
  });

  test("a failed save says so and puts back what was saved", async ({ signedIn: page, request, mock }) => {
    await seed(request);
    await openToday(page, "period");
    await expect(button(page, "Cramps")).toBeVisible();
    await mock.configure({ failNext: [{ method: "PUT", match: "/period/day" }] });
    await button(page, "Cramps").click();
    await expect(page.getByRole("status").or(page.getByRole("alert")).filter({ hasText: /.+/ }).first()).toBeVisible();
    await expect(button(page, "Cramps")).toHaveAttribute("aria-pressed", "false");
  });
});

test("Analytics shows the usual cycle, each one, symptoms and flow", async ({ signedIn: page, request }) => {
  await seed(request);
  await page.goto("/analytics?tab=period");
  const region = page.getByRole("region", { name: "Period", exact: true });
  await expect(region.getByText("27 to 29 days over 5 cycles")).toBeVisible();
  await expect(region.getByText("4 to 6 days over 6 periods")).toBeVisible();
  await expect(region.getByRole("region", { name: "Cycle by cycle" }).getByRole("listitem")).toHaveCount(6);
  await expect(region.getByRole("region", { name: "What you noted" }).getByRole("listitem").first()).toContainText("5 of 5, mostly days 1 to 2");
  await expect(region.getByRole("listitem", { name: "Day 2: Heavy" })).toBeVisible();
  await expect(region.getByText(/Loop never shows fertile days/)).toBeVisible();
});

test.describe("Settings", () => {
  test("dates can be turned off, and turning tracking off keeps what was logged", async ({ signedIn: page, request }) => {
    await seed(request);
    await page.goto("/settings");
    await expect(page.getByText("Worked out from what you logged").first()).toBeVisible();
    await page.getByRole("switch", { name: "Show when the next one is likely" }).click();
    await expect(page.getByRole("switch", { name: "Remind me on my phone 2 days before" })).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await openToday(page, "period");
    await expect(card(page).getByText("Day 26 of your cycle")).toBeVisible();
    await expect(card(page).getByText("Next period", { exact: true })).toHaveCount(0);

    await page.goto("/settings");
    await page.getByRole("switch", { name: "Track my period" }).click();
    await expect(page.getByText("Adds a Period tab to Today and Analytics.")).toBeVisible();
    await openToday(page);
    await expect(page.getByRole("tab", { name: "Period" })).toHaveCount(0);
    await page.goto("/settings");
    await page.getByRole("switch", { name: "Track my period" }).click();
    await expect(page.getByText("Worked out from what you logged").first()).toBeVisible();
  });

  test("period data can be left out of a download, and deleted", async ({ signedIn: page, request }) => {
    await page.goto("/settings");
    await expect(page.getByRole("button", { name: "Download JSON" })).toBeVisible();
    await expect(page.getByLabel("Include my period data")).toHaveCount(0);
    await seed(request);
    await page.reload();
    await page.getByLabel("Include my period data").uncheck();
    const asked = page.waitForRequest(/\/me\/export/);
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await asked).url()).toContain("period=false");

    await page.getByRole("button", { name: "Delete period data" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("button", { name: "Delete period data" })).toHaveCount(0);
    await expect(page.getByRole("switch", { name: "Track my period" })).not.toBeChecked();
    await openToday(page);
    await expect(page.getByRole("tab", { name: "Period" })).toHaveCount(0);
  });
});
