import type { Page } from "@playwright/test";
import { alert, expect, ring, test } from "./support/test";

// The mock API accepts 123456 as the app code (see MOCK_TOTP in e2e/mock-api/server.mjs).

async function turnOn(page: Page) {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Sign-in and security" })).toBeVisible();
  await page.getByRole("button", { name: "Turn on" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Password").fill("password123");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByRole("img", { name: "QR code to scan with your authenticator app" })).toBeVisible();
  await expect(dialog.getByTestId("two-step-key")).toHaveText("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP");
  await dialog.getByLabel("Code from the app").fill("123 456");
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByRole("heading", { name: "Save your backup codes" })).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Backup codes" }).getByRole("listitem")).toHaveCount(10);
  return dialog;
}

async function logInAgain(page: Page) {
  await page.getByRole("button", { name: "Log out" }).first().click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill("demo@loop.local");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
}

test.describe("two-step verification", () => {
  test("turning it on checks the password and the code, then shows backup codes to download", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Turn on" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Password").fill("wrong");
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Password is incorrect");
    await dialog.getByLabel("Password").fill("password123");
    await dialog.getByRole("button", { name: "Continue" }).click();
    await dialog.getByLabel("Code from the app").fill("111111");
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByRole("alert")).toContainText("That code didn’t work");
    await dialog.getByLabel("Code from the app").fill("123456");
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByText("7Q4K-9XRM")).toBeVisible();

    const downloading = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download" }).click();
    expect((await downloading).suggestedFilename()).toBe("loop-backup-codes.txt");

    await dialog.getByRole("button", { name: "I’ve saved them" }).click();
    await expect(dialog).toBeHidden();
    await expect(alert(page)).toContainText("Two-step verification is on");
    await expect(page.getByText("Authenticator app · 10 of 10 backup codes left")).toBeVisible();
    await expect(page.getByRole("button", { name: "Manage" })).toBeVisible();
  });

  test("signing in then asks for the app code", async ({ signedIn: page }) => {
    const dialog = await turnOn(page);
    await dialog.getByRole("button", { name: "I’ve saved them" }).click();
    await logInAgain(page);

    const code = page.getByLabel("6-digit code");
    await code.fill("000000");
    await expect(page.getByText("That code didn’t work. 4 tries left.")).toBeVisible();
    await code.fill("123456"); // six digits sign in without pressing Verify
    await page.waitForURL((u) => u.pathname === "/");
    await expect(ring(page)).toBeVisible();
  });

  test("a backup code signs in once and says how many are left", async ({ signedIn: page }) => {
    const dialog = await turnOn(page);
    await dialog.getByRole("button", { name: "I’ve saved them" }).click();
    await logInAgain(page);
    await page.getByRole("button", { name: "Use a backup code instead" }).click();
    await page.getByLabel("Backup code").fill("7q4k9xrm");
    await page.getByRole("button", { name: "Verify" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await expect(alert(page)).toContainText("Backup code used. 9 left.");

    await page.goto("/settings");
    await expect(page.getByText("Authenticator app · 9 of 10 backup codes left")).toBeVisible();
  });

  test("new backup codes and turning it off both need the password", async ({ signedIn: page }) => {
    const setup = await turnOn(page);
    await setup.getByRole("button", { name: "I’ve saved them" }).click();

    await page.getByRole("button", { name: "Manage" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Get new backup codes" }).click();
    await dialog.getByLabel("Password").fill("password123");
    await dialog.getByRole("button", { name: "Get new codes" }).click();
    await expect(dialog.getByRole("heading", { name: "Your new backup codes" })).toBeVisible();
    await expect(dialog.getByText("MRX9-K4Q7")).toBeVisible();
    await dialog.getByRole("button", { name: "I’ve saved them" }).click();

    await page.getByRole("button", { name: "Manage" }).click();
    await dialog.getByRole("button", { name: "Turn off two-step verification" }).click();
    await dialog.getByLabel("Password").fill("nope");
    await dialog.getByRole("button", { name: "Turn off" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Password is incorrect");
    await dialog.getByLabel("Password").fill("password123");
    await dialog.getByRole("button", { name: "Turn off" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Turn on" })).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).first().click();
    await page.waitForURL("**/login");
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL((u) => u.pathname === "/");
  });

  test("Back to log in returns to the password form", async ({ signedIn: page }) => {
    const dialog = await turnOn(page);
    await dialog.getByRole("button", { name: "I’ve saved them" }).click();
    await logInAgain(page);
    await page.getByRole("button", { name: "Back to log in" }).click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });
});
