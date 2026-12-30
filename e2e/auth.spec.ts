import { alert, expect, openToday, ring, test } from "./support/test";

test.describe("signing in and out", () => {
  test("signed-out visitors who open a page of the app are sent to the login page", async ({ page }) => {
    await page.goto("/habits");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("a wrong password shows an error and stays on the login page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(alert(page)).toHaveText("Incorrect email or password");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("logging in lands on Today with the day's progress", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
  });

  test("the session survives a reload", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(ring(page)).toBeVisible();
    await page.reload();
    await expect(ring(page)).toBeVisible();
  });

  test("a signed-in visitor is bounced away from the login page", async ({ signedIn: page }) => {
    await page.goto("/login");
    await expect(ring(page)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test("logging out returns to the login page and protects the app again", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/habits");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("if the browser refuses the sign-in cookie, the app says so instead of failing quietly", async ({ page, mock }) => {
    await mock.configure({ blockCookie: true });
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(alert(page)).toContainText("blocked the sign-in cookie");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("creating an account", () => {
  test("a new account starts empty, asks to verify the email, and is signed in", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Name (optional)").fill("Asha");
    await page.getByLabel("Email").fill("asha@example.com");
    await page.getByLabel("Password").fill("a-long-password");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.getByRole("heading", { name: "Nothing to do today" })).toBeVisible();
    await expect(page.getByRole("main").getByText("asha@example.com")).toBeVisible(); // in the verify-your-email banner
    await expect(page.getByRole("button", { name: "Resend email" })).toBeVisible();
  });

  test("a password under 8 characters is rejected before anything is sent", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Email").fill("asha@example.com");
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(alert(page)).toContainText("at least 8 characters");
    await expect(page).toHaveURL(/\/register$/);
  });

  test("an email that already has an account is refused", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("a-long-password");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(alert(page)).toContainText("already exists");
  });
});

test.describe("forgot password", () => {
  test("gives the same answer whether or not the email has an account", async ({ page }) => {
    for (const email of ["demo@loop.local", "nobody@example.com"]) {
      await page.goto("/forgot-password");
      await page.getByLabel("Email").fill(email);
      await page.getByRole("button", { name: "Send reset link" }).click();
      await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
      await expect(page.getByText(`If there’s an account for`)).toBeVisible();
    }
  });

  test("the login page links to it", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });
});

test("the Today page is reachable once signed in (smoke)", async ({ signedIn: page }) => {
  await openToday(page);
  await expect(page.getByRole("heading", { name: "Today’s habits" })).toBeVisible();
});
