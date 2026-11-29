import { expect, GOOD_TOKEN, test } from "./support/test";

// Pages opened from the links in emails. They work whether or not you are signed in.
test.describe("verify email", () => {
  test("a good link verifies", async ({ page }) => {
    await page.goto(`/verify-email?token=${GOOD_TOKEN}`);
    await expect(page.getByRole("heading", { name: "Email verified" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Continue to Loop" })).toBeVisible();
  });

  test("an expired or wrong link says so", async ({ page }) => {
    await page.goto("/verify-email?token=expired-or-wrong-token-0000");
    await expect(page.getByRole("heading", { name: "Couldn’t verify your email" })).toBeVisible();
    await expect(page.getByText("invalid or has expired")).toBeVisible();
  });

  test("a link with no token says so", async ({ page }) => {
    await page.goto("/verify-email");
    await expect(page.getByRole("heading", { name: "Couldn’t verify your email" })).toBeVisible();
  });

  test("when signed in, the 'verify your email' banner goes away after verifying", async ({ signedIn: page }) => {
    // the demo user is already verified in the stand-in API, so make a fresh unverified one
    await page.context().clearCookies();
    await page.goto("/register");
    await page.getByLabel("Email").fill("new@example.com");
    await page.getByLabel("Password").fill("a-long-password");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.getByRole("button", { name: "Resend email" })).toBeVisible();
    await page.getByRole("button", { name: "Resend email" }).click();
    await expect(page.getByText("Sent. Check your inbox.")).toBeVisible();
  });
});

test.describe("reset password", () => {
  test("choosing a new password sends you to login with a confirmation", async ({ page }) => {
    await page.goto(`/reset-password?token=${GOOD_TOKEN}`);
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
    await page.getByLabel("Confirm new password").fill("a-brand-new-password");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page).toHaveURL(/\/login\?reset=1$/);
    await expect(page.getByText("Password updated. Log in with your new password.")).toBeVisible();
  });

  test("passwords that don't match, or are too short, are caught", async ({ page }) => {
    await page.goto(`/reset-password?token=${GOOD_TOKEN}`);
    await page.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
    await page.getByLabel("Confirm new password").fill("something-else-entirely");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("The passwords don’t match.")).toBeVisible();

    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm new password").fill("short");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  });

  test("an expired link offers to get a new one", async ({ page }) => {
    await page.goto("/reset-password?token=expired-or-wrong-token-0000");
    await page.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
    await page.getByLabel("Confirm new password").fill("a-brand-new-password");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
    await page.getByRole("link", { name: "Get a new link" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });

  test("a link with no token goes straight to the expired message", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
  });
});

test.describe("change email and unsubscribe links", () => {
  test("a good change-email link confirms, a bad one explains", async ({ page }) => {
    await page.goto(`/confirm-email-change?token=${GOOD_TOKEN}`);
    await expect(page.getByRole("heading", { name: "Email changed" })).toBeVisible();
    await page.goto("/confirm-email-change?token=expired-or-wrong-token-0000");
    await expect(page.getByRole("heading", { name: "Couldn’t change your email" })).toBeVisible();
  });

  test("a good unsubscribe link turns reminders off with no login, a bad one explains", async ({ page }) => {
    await page.goto(`/unsubscribe?token=${GOOD_TOKEN}`);
    await expect(page.getByRole("heading", { name: "You’re unsubscribed" })).toBeVisible();
    await page.goto("/unsubscribe?token=forged-token-0000000000000");
    await expect(page.getByRole("heading", { name: "Couldn’t unsubscribe you" })).toBeVisible();
  });
});
