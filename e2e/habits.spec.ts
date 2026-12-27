import { alert, checkbox, expect, openToday, ring, test } from "./support/test";

test.describe("checking habits off", () => {
  test("ticking a habit updates the day's progress and is saved", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
    await checkbox(page, "Write a journal entry").click();
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
    await expect(ring(page)).toHaveAccessibleName("6 of 7 habits done");
    await page.reload();
    await expect(ring(page)).toHaveAccessibleName("6 of 7 habits done");
    await expect(checkbox(page, "Write a journal entry")).toBeChecked();
  });

  test("unticking works too", async ({ signedIn: page }) => {
    await openToday(page);
    await checkbox(page, "Wake up at 6:30").click();
    await expect(checkbox(page, "Wake up at 6:30")).not.toBeChecked();
    await expect(ring(page)).toHaveAccessibleName("4 of 7 habits done");
  });

  test("a streak grows when today is ticked", async ({ signedIn: page }) => {
    await openToday(page);
    // (the streak is written twice in the page: once for phones, hidden here, once for wider screens)
    const row = page.getByRole("listitem").filter({ hasText: "Write a journal entry" });
    await expect(row.getByText("12 day streak").locator("visible=true")).toBeVisible();
    await checkbox(page, "Write a journal entry").click();
    await expect(row.getByText("13 day streak").locator("visible=true")).toBeVisible();
  });

  test("if the server refuses, the tick is undone and the user is told", async ({ signedIn: page, mock }) => {
    await openToday(page);
    await mock.configure({ failNext: [{ method: "PUT", match: "/completions/" }] });
    await checkbox(page, "Write a journal entry").click();
    await expect(alert(page)).toContainText("Couldn’t update that habit");
    await expect(checkbox(page, "Write a journal entry")).not.toBeChecked();
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
  });
});

test.describe("schedules on the Today page", () => {
  test("a weekdays-only habit is set aside on a weekend and left out of the progress", async ({ signedIn: page }) => {
    await openToday(page);
    const rest = page.getByRole("heading", { name: "Not scheduled today" });
    await expect(rest).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Two-hour deep work block" })).toContainText("Weekdays");
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done"); // 8 habits, 7 count today
  });

  test("a 'times a week' habit shows its weekly progress", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(page.getByRole("listitem").filter({ hasText: "20-minute workout" })).toContainText("2 of 3 this week");
  });
});

test.describe("adding a habit", () => {
  test("an every-day habit appears and counts toward today", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Stretch for 5 minutes");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog).toBeHidden();
    await expect(checkbox(page, "Stretch for 5 minutes")).toBeVisible();
    await expect(ring(page)).toHaveAccessibleName("5 of 8 habits done");
  });

  test("a name is required", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Add habit" }).click();
    await expect(alert(page)).toHaveText("Give your habit a name.");
  });

  test("choosing a time picks the matching time of day", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Time", { exact: true }).fill("14:30");
    await expect(dialog.getByRole("radio", { name: "Afternoon" })).toBeChecked();
    await dialog.getByLabel("Time", { exact: true }).fill("21:00");
    await expect(dialog.getByRole("radio", { name: "Evening" })).toBeChecked();
  });

  test("a weekdays habit made on a Sunday is a rest day, not a miss", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Check email once");
    await dialog.getByRole("radio", { name: "Some days" }).click();
    await expect(dialog.getByRole("button", { name: "Mon" })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByRole("button", { name: "Sat" })).toHaveAttribute("aria-pressed", "false");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Check email once" })).toContainText("Weekdays");
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done"); // unchanged: it isn't expected today
  });

  test("at least one day must stay selected", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Some days" }).click();
    for (const day of ["Tue", "Wed", "Thu", "Fri"]) await dialog.getByRole("button", { name: day }).click();
    await dialog.getByRole("button", { name: "Mon" }).click(); // the last one: ignored
    await expect(dialog.getByRole("button", { name: "Mon" })).toHaveAttribute("aria-pressed", "true");
  });

  test("a '3 times a week' habit starts at 0 of 3 and counts as it goes", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Go for a run");
    await dialog.getByRole("radio", { name: "Per week" }).click();
    await expect(dialog.getByText("times a week")).toBeVisible();
    await dialog.getByRole("button", { name: "Add habit" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "Go for a run" });
    await expect(row).toContainText("0 of 3 this week");
    await checkbox(page, "Go for a run").click();
    await expect(row).toContainText("1 of 3 this week");
  });
});

test.describe("managing habits", () => {
  test("the Habits page lists every habit with its schedule", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await expect(page.getByText("8 habits")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "20-minute workout" })).toContainText("3 times a week");
    await expect(page.getByRole("listitem").filter({ hasText: "Two-hour deep work block" })).toContainText("Weekdays");
  });

  test("renaming a habit", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Read 20 pages" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Edit habit" })).toBeVisible();
    await expect(dialog.getByLabel("Habit name")).toHaveValue("Read 20 pages");
    await dialog.getByLabel("Habit name").fill("Read 30 pages");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Read 30 pages" })).toBeVisible();
  });

  test("changing how often a habit is expected", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Edit Meditate for 10 minutes" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Per week" }).click();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Meditate for 10 minutes" })).toContainText("3 times a week");
  });

  test("deleting asks first, names the streak, and can be cancelled", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Delete Wake up at 6:30" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("22 day streak");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Wake up at 6:30" })).toBeVisible();

    await page.getByRole("button", { name: "Delete Wake up at 6:30" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete habit" }).click();
    await expect(page.getByRole("button", { name: "Delete Wake up at 6:30" })).toHaveCount(0);
    await expect(page.getByText("7 habits")).toBeVisible();
  });

  test("a deleted habit can be restored with its streak", async ({ signedIn: page }) => {
    await page.goto("/habits");
    await page.getByRole("button", { name: "Delete Wake up at 6:30" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete habit" }).click();
    const deleted = page.getByRole("heading", { name: "Deleted habits" });
    await expect(deleted).toBeVisible();
    await page.getByRole("button", { name: "Restore Wake up at 6:30" }).click();
    await expect(page.getByText("8 habits")).toBeVisible();
    await expect(deleted).toHaveCount(0);
    await expect(page.getByRole("listitem").filter({ hasText: "Wake up at 6:30" })).toContainText("22 day streak");
  });

  test("with no habits left, Today and Habits show a friendly empty state", async ({ signedIn: page }) => {
    await page.goto("/habits");
    for (const name of ["Wake up at 6:30", "Drink 2 glasses of water", "20-minute workout", "Meditate for 10 minutes", "Read 20 pages", "Two-hour deep work block", "Write a journal entry", "No screens after 10 PM"]) {
      await page.getByRole("button", { name: `Delete ${name}` }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Delete habit" }).click();
      await expect(page.getByRole("button", { name: `Delete ${name}` })).toHaveCount(0);
    }
    await expect(page.getByRole("heading", { name: "No habits yet" })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Nothing to do today" })).toBeVisible();
  });
});

test("Analytics shows this week's numbers and compares with last week", async ({ signedIn: page }) => {
  await page.goto("/analytics");
  await expect(page.getByText("Completion rate")).toBeVisible();
  await expect(page.getByText(/points on last week|Same as last week|Not enough data/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "By habit" })).toBeVisible();
  await expect(page.getByText("Read 20 pages").first()).toBeVisible();
});

test.describe("count goals", () => {
  test("a count habit fills up with + and is done once it reaches its goal", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Drink water");
    await dialog.getByRole("switch", { name: "Count toward a goal" }).click();
    await dialog.getByLabel("Daily goal").fill("3");
    await dialog.getByLabel("Unit (optional)").fill("glasses");
    await dialog.getByRole("button", { name: "Add habit" }).click();

    const row = page.getByRole("listitem").filter({ hasText: "Drink water" });
    await expect(row).toContainText("Goal 3 glasses");
    const amount = page.getByLabel("Amount for Drink water");
    await expect(amount).toHaveValue("0");
    const more = page.getByRole("button", { name: "One more for Drink water" });
    await more.click();
    await more.click();
    await expect(amount).toHaveValue("2");
    await expect(checkbox(page, "Drink water")).toHaveAttribute("aria-checked", "false");
    await more.click();
    await expect(checkbox(page, "Drink water")).toHaveAttribute("aria-checked", "true");

    await page.getByRole("button", { name: "One less for Drink water" }).click();
    await expect(checkbox(page, "Drink water")).toHaveAttribute("aria-checked", "false");
    await page.reload();
    await expect(amount).toHaveValue("2");
  });

  test("ticking a count habit fills it to the goal, and unticking empties it", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Push-ups");
    await dialog.getByRole("switch", { name: "Count toward a goal" }).click();
    await dialog.getByLabel("Daily goal").fill("20");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    const amount = page.getByLabel("Amount for Push-ups");
    await checkbox(page, "Push-ups").click();
    await expect(amount).toHaveValue("20");
    await checkbox(page, "Push-ups").click();
    await expect(amount).toHaveValue("0");
  });

  test("a big amount can be typed instead of pressing + again and again", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Steps");
    await dialog.getByRole("switch", { name: "Count toward a goal" }).click();
    await dialog.getByLabel("Daily goal").fill("1000");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    const amount = page.getByLabel("Amount for Steps");
    const check = checkbox(page, "Steps");

    // the row stays inside its card, last button included
    const row = page.getByRole("listitem").filter({ has: amount });
    expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);

    // Enter saves, and + carries on from there
    await amount.click();
    await page.keyboard.type("400");
    await page.keyboard.press("Enter");
    await expect(check).toHaveAttribute("aria-checked", "false");
    await page.getByRole("button", { name: "One more for Steps" }).click();
    await expect(amount).toHaveValue("401");

    // Escape, an empty box, letters and too much all leave the saved amount alone
    await amount.fill("7");
    await amount.press("Escape");
    await expect(amount).toHaveValue("401");
    await amount.fill("");
    await amount.press("Enter");
    await expect(amount).toHaveValue("401");
    await amount.pressSequentially("x");
    await expect(amount).toHaveValue("401");
    await amount.fill("10001");
    await amount.press("Enter");
    await expect(page.getByText("Enter a whole number from 0 to 10,000.")).toBeVisible();
    await expect(amount).toHaveValue("401");

    // pressing + while still typing adds to what was typed
    await amount.fill("600");
    await page.getByRole("button", { name: "One more for Steps" }).click();
    await expect(amount).toHaveValue("601");

    // pressing the check box after typing the whole goal keeps it done, rather than unticking it again
    await amount.fill("1,250");
    await check.click();
    await expect(check).toHaveAttribute("aria-checked", "true");
    await expect(amount).toHaveValue("1250");
    await page.reload();
    await expect(amount).toHaveValue("1250");
    await expect(check).toHaveAttribute("aria-checked", "true");
    await check.click();
    await expect(amount).toHaveValue("0");
  });

  test("an amount can be typed for a past day", async ({ signedIn: page, request }) => {
    await request.post("http://localhost:4000/__test/habits-seed", { data: {} });
    await openToday(page);
    const amount = page.getByLabel("Amount for Push-ups");
    const today = await amount.inputValue();
    await page.getByRole("button", { name: /Sat 21/ }).click();
    await expect(page.getByRole("button", { name: "Back to today" })).toBeVisible();
    await amount.fill("120");
    await amount.press("Enter");
    await expect(checkbox(page, "Push-ups")).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Back to today" }).click();
    await expect(amount).toHaveValue(today);
    await page.getByRole("button", { name: /Sat 21/ }).click();
    await expect(amount).toHaveValue("120");
  });

  test("a goal must be a whole number of at least 1", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Habit name").fill("Steps");
    await dialog.getByRole("switch", { name: "Count toward a goal" }).click();
    await dialog.getByLabel("Daily goal").fill("0");
    await dialog.getByRole("button", { name: "Add habit" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Enter a whole number from 1 to 10,000.");
  });
});
