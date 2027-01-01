import { expect, test } from "./support/test";

const MOCK = "http://localhost:4000";

test.describe("savings goals", () => {
  test("a goal is made with a schedule, filled, dipped into and changed", async ({ signedIn: page }) => {
    await page.goto("/money");
    await page.getByRole("navigation", { name: "Money" }).getByRole("link", { name: "Goals" }).click();
    await page.getByRole("button", { name: "+ Add your first goal" }).click();
    const form = page.getByRole("dialog", { name: "New goal" });
    await form.getByLabel("Name").fill("New bike");
    await form.getByRole("button", { name: "More icons" }).click();
    await form.getByRole("radio", { name: "Bike", exact: true }).click();
    await form.getByLabel("How much do you need?").fill("90,000");
    await form.getByLabel("Already saved (optional)").fill("10000");
    await form.getByRole("switch", { name: "Set aside automatically" }).click();
    await form.getByLabel("Amount each time").fill("8000");
    await expect(form.getByText(/At ₹8,000 you’ll be done by/)).toBeVisible();
    await form.getByRole("button", { name: "Create goal" }).click();
    await expect(form).toHaveCount(0);

    await page.getByRole("button", { name: "Add to New bike" }).click();
    const add = page.getByRole("dialog", { name: "Add to New bike" });
    await add.getByLabel("Amount").fill("5000");
    await add.getByLabel("Note (optional)").fill("Bonus");
    await add.getByRole("button", { name: "Add ₹5,000" }).click();
    await expect(add).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "New bike: saved" })).toHaveAttribute("aria-valuenow", "16");

    // the goal's own page
    await page.getByRole("link", { name: "New bike" }).click();
    await expect(page.getByRole("heading", { name: "New bike" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Saved over time: ₹15,000 of ₹90,000/ })).toBeVisible();
    await page.getByRole("button", { name: "Take out" }).click();
    const out = page.getByRole("dialog", { name: "Take out of New bike" });
    await out.getByLabel("Amount").fill("20000");
    await out.getByRole("button", { name: "Take out", exact: true }).click();
    await expect(out.getByRole("alert")).toHaveText("There’s ₹15,000 in this goal.");
    await out.getByLabel("Amount").fill("2000");
    await out.getByRole("button", { name: "Take out", exact: true }).click();
    await expect(page.getByText("saved · ₹77,000 to go")).toBeVisible();

    // delete one amount, then undo
    await page.getByRole("button", { name: /^Bonus/ }).click();
    await page.getByRole("dialog", { name: "Change amount" }).getByRole("button", { name: /^Delete/ }).click();
    await expect(page.getByText("saved · ₹82,000 to go")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("saved · ₹77,000 to go")).toBeVisible();
  });

  test("pace, free to spend, Today and Analytics; finishing logs the purchase", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/money-seed`);
    await request.post(`${MOCK}/__test/goals-seed`);
    // what went into the goals in earlier months came from somewhere, so nothing carries into this one
    expect((await page.request.post("/api/v1/money/entries", { data: { kind: "Income", amount: 8_500_000, category: "salary", date: "2026-10-31" } })).status()).toBe(201);
    await page.goto("/money/goals");
    const goals = page.getByRole("list", { name: "Goals" }).getByRole("listitem");
    await expect(goals.filter({ hasText: "Goa trip" })).toContainText("On track");
    await expect(goals.filter({ hasText: "New laptop" })).toContainText("Behind");
    await expect(goals.filter({ hasText: "New laptop" })).toContainText("a month would make it");
    await expect(page.getByText("₹59,730 left minus ₹17,000 set aside")).toBeVisible();

    await page.goto("/money");
    await expect(page.getByText("₹42,730 free")).toBeVisible();
    await page.goto("/?tab=money");
    await expect(page.getByRole("link", { name: /New laptop is 55% there/ })).toBeVisible();
    await page.goto("/analytics?tab=money");
    await expect(page.getByRole("region", { name: "Set aside for goals" })).toContainText("Emergency fund");

    await page.goto("/money/goals");
    await page.getByRole("button", { name: "Finish Headphones" }).click();
    const finish = page.getByRole("dialog", { name: "You did it" });
    await finish.getByLabel("What it cost").fill("11490");
    await finish.getByLabel("Category").selectOption({ label: "Shopping › Electronics" });
    await expect(finish.getByText("₹510 is left over")).toBeVisible();
    await finish.getByRole("button", { name: "Finish goal" }).click();
    await expect(finish).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Headphones ₹11,490/ })).toBeVisible();
    await expect(page.getByText("₹43,240").first()).toBeVisible(); // only the ₹510 left over was freed
    await page.goto("/money");
    await expect(page.getByRole("button", { name: /Headphones/ })).toContainText("Shopping › Electronics");
  });

  test("a finished goal can be opened again, and a goal deleted", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/goals-seed`);
    await page.goto("/money/goals");
    await page.getByRole("link", { name: /Bike service/ }).click();
    await expect(page.getByText(/Finished .* · bought for ₹6,500/)).toBeVisible();
    await page.getByRole("button", { name: "Reopen" }).click();
    await expect(page.getByText("You have what you need for Bike service.")).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("dialog", { name: "Delete Bike service?" }).getByRole("button", { name: "Delete goal" }).click();
    await expect(page).toHaveURL(/\/money\/goals$/);
    await expect(page.getByText("Goa trip").first()).toBeVisible();
    await expect(page.getByText("Bike service")).toHaveCount(0);
  });
});
