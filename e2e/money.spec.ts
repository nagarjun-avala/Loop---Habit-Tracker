import { expect, test } from "./support/test";

const MOCK = "http://localhost:4000";

test.describe("money", () => {
  test("an expense is added, changed, deleted and brought back", async ({ signedIn: page }) => {
    await page.goto("/money");
    await expect(page.getByText("Nothing logged this month yet")).toBeVisible();

    await page.getByRole("button", { name: "+ Add your first expense" }).click();
    const dialog = page.getByRole("dialog", { name: "Add expense" });
    await dialog.getByLabel("Amount").fill("450");
    await dialog.getByRole("radio", { name: "Food and dining" }).click();
    await dialog.getByRole("radio", { name: "Restaurants" }).click();
    await dialog.getByLabel("Note (optional)").fill("Lunch with Ravi");
    await dialog.getByRole("button", { name: "Add expense" }).click();
    await expect(dialog).toHaveCount(0);

    const entry = page.getByRole("button", { name: /Lunch with Ravi/ });
    await expect(entry).toContainText("Food and dining › Restaurants");
    await expect(entry).toContainText("₹450");
    await expect(page.getByText("Spending by category")).toBeVisible();

    // change the amount
    await entry.click();
    const edit = page.getByRole("dialog", { name: "Edit expense" });
    await edit.getByLabel("Amount").fill("520");
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(entry).toContainText("₹520");

    // delete, then undo
    await entry.click();
    await edit.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("button", { name: /Lunch with Ravi/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: /Lunch with Ravi/ })).toContainText("₹520");
  });

  test("what a month leaves over carries into the next", async ({ signedIn: page }) => {
    const add = async (button: string, amount: string) => {
      await page.getByRole("button", { name: button, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Amount").fill(amount);
      await dialog.getByLabel("Date").fill("2026-10-31");
      await dialog.getByRole("button", { name: /^Add (expense|income)$/ }).click();
      await expect(dialog).toHaveCount(0);
    };
    await page.goto("/money");
    await expect(page.getByText("Income minus spent")).toBeVisible();
    await add("+ Income", "2000");
    await add("+ Expense", "756");
    await expect(page.getByText("Includes ₹1,244 from earlier months")).toBeVisible();
    await expect(page.getByText("₹1,244", { exact: true })).toBeVisible();
    await expect(page.getByText("Nothing logged this month yet")).toBeVisible();
    // nothing yet isn't a fall of 100%
    await expect(page.getByText("Nothing yet this month")).toHaveCount(2);
    await expect(page.getByText("100%")).toHaveCount(0);

    // overspending carries over too
    await add("+ Expense", "1500");
    await expect(page.getByText("Includes −₹256 from earlier months")).toBeVisible();
    await expect(page.getByText("−₹256", { exact: true })).toBeVisible();

    // or the month starts from 0, and back
    await page.getByRole("button", { name: "Start from ₹0" }).click();
    await expect(page.getByText("−₹256 from earlier months is left out")).toBeVisible();
    await expect(page.getByText("Includes −₹256 from earlier months")).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Includes −₹256 from earlier months")).toBeVisible();

    await page.getByRole("button", { name: "Previous month" }).click();
    await expect(page.getByText("October 2026")).toBeVisible();
    await expect(page.getByText("Income minus spent")).toBeVisible(); // nothing came before it
    await expect(page.getByRole("button", { name: "Start from ₹0" })).toHaveCount(0);
  });

  test("a month shows categories, subcategories and budgets; Today and Analytics sum it up", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/money-seed`);
    await page.goto("/money");
    await expect(page.getByText("November 2026")).toBeVisible();
    await expect(page.getByText("₹80,000").first()).toBeVisible(); // salary

    const food = page.getByRole("button", { name: /Food and dining/ }).first();
    await food.click();
    await expect(page.getByText("Coffee and snacks").first()).toBeVisible();

    await expect(page.getByText("₹20,270 of ₹40,000 · ₹19,730 left")).toBeVisible(); // overall budget

    // filters narrow the list
    await page.getByRole("radiogroup", { name: "Show entries" }).getByRole("radio", { name: "Income" }).click();
    await expect(page.getByText("BigBasket order")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Salary/ }).last()).toBeVisible();

    // Today's card
    await page.goto("/?tab=money");
    await expect(page.getByText("spent today")).toBeVisible();
    await expect(page.getByText("₹19,730 left of this month’s budget")).toBeVisible();

    // Analytics card
    await page.goto("/analytics?tab=money");
    await expect(page.getByText("Income vs spending, running total")).toBeVisible();
    await expect(page.getByText("Largest expenses")).toBeVisible();
  });

  test("a repeating rent adds itself each month and shows what's coming up", async ({ signedIn: page }) => {
    await page.goto("/money");
    await page.getByRole("button", { name: "+ Expense" }).click();
    const dialog = page.getByRole("dialog", { name: "Add expense" });
    await dialog.getByLabel("Amount").fill("18000");
    await dialog.getByRole("radio", { name: "Rent and housing" }).click();
    await dialog.getByLabel("Note (optional)").fill("Rent");
    await dialog.getByRole("switch", { name: "Repeat" }).click();
    await dialog.getByLabel("First date").fill("2026-09-01");
    await dialog.getByLabel("How often").selectOption("monthly");
    await dialog.getByRole("button", { name: "Add expense" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(page.getByRole("button", { name: /^Rent/ }).first()).toContainText("₹18,000");
    await expect(page.getByText("Coming up")).toBeVisible();
    await expect(page.getByText("Tue 1 Dec").first()).toBeVisible();

    // earlier months got theirs too
    await page.getByRole("button", { name: "Previous month" }).click();
    await expect(page.getByText("October 2026")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Rent/ }).first()).toContainText("₹18,000");
  });
});
