import type { Page } from "@playwright/test";
import hi from "../messages/hi.json";
import te from "../messages/te.json";
import { checkbox, expect, openToday, test } from "./support/test";

// The app in Hindi and Telugu. Expected words come from messages/*.json, so rewording a translation doesn't break a test.
const API = "http://localhost:3000/api/v1";
const TEXTS = { hi, te } as const;
type Code = keyof typeof TEXTS;
const textIn = (language: Code) => (key: keyof typeof hi) => TEXTS[language][key] as string;
const useLanguage = async (page: Page, language: Code) => void (await page.context().request.patch(`${API}/me`, { data: { language } }));

for (const language of ["hi", "te"] as const) {
  const t = textIn(language);
  test.describe(language === "hi" ? "in Hindi" : "in Telugu", () => {
    test("every main page is in the language, and what people typed stays as it is", async ({ signedIn: page }) => {
      await useLanguage(page, language);
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      for (const [path, heading, title] of [
        ["/tasks", "To-dos", "To-dos"], ["/habits", "Your habits", "Habits"], ["/analytics", "Analytics", "Analytics"], ["/settings", "Settings", "Settings"],
      ] as const) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: t(heading), exact: true })).toBeVisible();
        await expect(page).toHaveTitle(`Loop – ${t(title)}`);
        await expect(page.locator("html")).toHaveAttribute("lang", language);
      }
      await page.goto("/");
      await expect(page.getByRole("heading", { name: t("Today’s habits") })).toBeVisible();
      await expect(checkbox(page, "Meditate for 10 minutes")).toBeVisible();
      expect(problems).toEqual([]);
    });

    test("a habit can be added and ticked", async ({ signedIn: page }) => {
      await useLanguage(page, language);
      await page.goto("/");
      await page.getByRole("button", { name: t("Add habit") }).first().click();
      const dialog = page.getByRole("dialog");
      const sent = page.waitForRequest((r) => r.url().endsWith("/habits") && r.method() === "POST");
      await dialog.getByRole("textbox").first().fill("योग / యోగా");
      await dialog.getByRole("button", { name: t("Add habit") }).click();
      expect((await sent).postDataJSON()).toMatchObject({ name: "योग / యోగా", group: "Morning" }); // values stay the API's own
      expect((await sent).headers()["x-loop-language"]).toBe(language);
      await checkbox(page, "योग / యోగా").click();
      await expect(checkbox(page, "योग / యోగా")).toHaveAttribute("aria-checked", "true");
    });
  });
}

test.describe("choosing a language", () => {
  test("in Settings it changes at once, is kept, and can be changed back", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const saved = page.waitForRequest((r) => r.url().endsWith("/api/v1/me") && r.method() === "PATCH");
    await page.getByLabel("Language").selectOption("te");
    expect((await saved).postDataJSON()).toEqual({ language: "te" });
    await expect(page.getByRole("heading", { level: 1, name: te["Settings"] })).toBeVisible();
    await expect(page.getByLabel(te["Language"], { exact: true })).toBeFocused(); // the keyboard stays where it was
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: te["Settings"] })).toBeVisible();
    await page.getByLabel(te["Language"], { exact: true }).selectOption("en");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page).toHaveTitle("Loop – Settings");
  });

  test("a language that can't be saved changes nothing and says so", async ({ signedIn: page, mock }) => {
    await page.goto("/settings");
    await mock.configure({ failNext: [{ method: "PATCH", match: "/me" }] });
    await page.getByLabel("Language").selectOption("hi");
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page.getByLabel("Language")).toHaveValue("en");
  });

  test("picked while signing up, it goes to the new account", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: "हिन्दी" }).click();
    await expect(page.getByRole("button", { name: "हिन्दी" })).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveTitle(`Loop – ${hi["Sign up"]}`);
    await page.locator('input[type="email"]').fill("nayi@example.com");
    await page.locator('input[type="password"]').first().fill("password123");
    const sent = page.waitForRequest((r) => r.url().endsWith("/auth/register"));
    await page.locator('button[type="submit"]').click();
    expect((await sent).postDataJSON()).toMatchObject({ language: "hi" });
    await expect(page.getByRole("link", { name: hi["Settings"] }).first()).toBeVisible();
  });

  test("an account in English stays in English when the browser is in Hindi", async ({ browser, request }) => {
    const { token } = await (await request.post("http://localhost:4000/__test/session")).json();
    const context = await browser.newContext({ locale: "hi-IN" });
    await context.addCookies([{ name: "loop_session", value: token, url: "http://localhost:3000" }]);
    const page = await context.newPage();
    await openToday(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await context.close();
  });

  test("signed out, the pages start in the browser's language", async ({ browser }) => {
    const context = await browser.newContext({ locale: "te-IN" });
    const page = await context.newPage();
    await page.goto("/login");
    await expect(page).toHaveTitle(`Loop – ${te["Log in"]}`);
    await expect(page.getByRole("link", { name: te["Pricing"], exact: true })).toBeVisible();
    await page.goto("/terms"); // still English, and it says so
    await expect(page.getByText(te["This page is in English for now."])).toBeVisible();
    await context.close();
  });

  test("a confirmation link is used once, whatever the language", async ({ browser }) => {
    const context = await browser.newContext({ locale: "hi-IN" });
    const page = await context.newPage();
    let posts = 0;
    page.on("request", (r) => { if (r.url().endsWith("/auth/verify-email")) posts++; });
    await page.goto("/verify-email?token=good-token-0123456789abcdef");
    await expect(page.getByText(hi["Thanks. Your email is confirmed and you can now recover your account if you forget your password."])).toBeVisible();
    expect(posts).toBe(1);
    await context.close();
  });
});
