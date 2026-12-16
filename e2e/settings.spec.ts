import { alert, expect, openToday, test } from "./support/test";

const saved = (page: import("@playwright/test").Page, containing: string) =>
  page.waitForResponse((r) => r.url().includes("/api/v1/me") && r.request().method() === "PATCH" && (r.request().postData() ?? "").includes(containing));

test.describe("profile and preferences", () => {
  test("the name is saved and used in the greeting", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const done = saved(page, "Asha");
    await page.getByLabel("Your name").fill("Asha");
    await done;
    await page.goto("/"); // a full reload proves it came back from the server
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Asha");
  });

  test("an edit made just before reloading the page is not lost", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByLabel("Your name").fill("Ravi");
    await page.reload(); // well inside the typing pause, so only the save-on-leave can have stored it
    await expect(page.getByLabel("Your name")).toHaveValue("Ravi");
  });

  test("an edit made just before logging out is saved first", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const order: string[] = [];
    page.on("request", (r) => {
      const path = new URL(r.url()).pathname;
      if (path === "/api/v1/me" && r.method() === "PATCH") order.push("save");
      if (path === "/api/v1/auth/logout") order.push("logout");
    });
    await page.getByLabel("Your name").fill("Meera");
    await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login/);
    expect(order.slice(0, 2)).toEqual(["save", "logout"]);
  });

  test("the first day of the week is saved and orders the weekday picker", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const done = saved(page, "weekStartsOn");
    await page.getByLabel("Week starts on").selectOption("Sunday");
    await done;
    await page.reload();
    await expect(page.getByLabel("Week starts on")).toHaveValue("0");

    await openToday(page);
    await page.getByRole("button", { name: "Add habit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Some days" }).click();
    await expect(dialog.getByRole("group", { name: "Days of the week" }).getByRole("button").first()).toHaveText("Sun");
  });

  test("the theme can be chosen and is remembered", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("the header's sun/moon button flips the theme", async ({ signedIn: page }) => {
    await openToday(page);
    await page.getByRole("radio").first().isVisible().catch(() => undefined);
    const before = await page.locator("html").getAttribute("class");
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect.poll(() => page.locator("html").getAttribute("class")).not.toBe(before);
  });

  test("the daily reminder can be switched off and stays off", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const toggle = page.getByRole("switch", { name: "Daily reminder" });
    await expect(toggle).toBeChecked();
    const done = saved(page, "reminderEnabled");
    await toggle.click();
    await done;
    await page.reload();
    await expect(page.getByRole("switch", { name: "Daily reminder" })).not.toBeChecked();
  });
});

test.describe("account", () => {
  test("changing the password checks the old one and the confirmation", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Change password" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Current password").fill("wrong-current");
    await dialog.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
    await dialog.getByLabel("Confirm new password").fill("a-different-password");
    await dialog.getByRole("button", { name: "Update password" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("The new passwords don’t match.");

    await dialog.getByLabel("Confirm new password").fill("a-brand-new-password");
    await dialog.getByRole("button", { name: "Update password" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Password is incorrect");

    await dialog.getByLabel("Current password").fill("password123");
    await dialog.getByRole("button", { name: "Update password" }).click();
    await expect(dialog).toBeHidden();
    await expect(alert(page)).toContainText("Password updated");
  });

  test("changing the email asks for the password, then waits for the link and can be cancelled", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Change email" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("New email").fill("new-address@example.com");
    await dialog.getByLabel("Your password").fill("wrong");
    await dialog.getByRole("button", { name: "Send confirmation link" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Password is incorrect");

    await dialog.getByLabel("Your password").fill("password123");
    await dialog.getByRole("button", { name: "Send confirmation link" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Waiting for you to confirm")).toContainText("new-address@example.com");

    await page.getByRole("button", { name: "Cancel change" }).click();
    await expect(page.getByText("Waiting for you to confirm")).toHaveCount(0);
  });

  test("deleting the account needs the password and then signs you out for good", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Confirm with your password").fill("wrong");
    await dialog.getByRole("button", { name: "Delete account" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Password is incorrect");

    await dialog.getByLabel("Confirm with your password").fill("password123");
    await dialog.getByRole("button", { name: "Delete account" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });
});
