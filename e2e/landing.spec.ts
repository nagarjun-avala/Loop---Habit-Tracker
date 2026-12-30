import hi from "../messages/hi.json";
import te from "../messages/te.json";
import { expect, ring, test } from "./support/test";

const HEADLINE = "Build the habits you keep meaning to.";

test.describe("the landing page", () => {
  test("signed-out visitors see it at the site's address, with ways to sign up and log in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
    await expect(page).toHaveURL("http://localhost:3000/");
    await expect(page).toHaveTitle("Loop – A calm habit tracker");
    await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    await page.getByRole("link", { name: "Start for free" }).first().click();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("it arrives as text, before any script runs, with a picture for shared links", async ({ request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain(HEADLINE);
    const image = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
    expect(image).toBeTruthy();
    const { pathname, search } = new URL(image!);
    const res = await request.get(pathname + search);
    expect(res.headers()["content-type"]).toBe("image/png");
  });

  test("signed in, the same address is Today", async ({ signedIn: page }) => {
    let landed = false;
    page.on("response", async (r) => { if (r.request().isNavigationRequest() && (await r.text().catch(() => "")).includes(HEADLINE)) landed = true; });
    await page.goto("/");
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
    expect(landed).toBe(false);
  });

  test("logging in from it leads to Today", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Log in" }).click();
    await page.getByLabel("Email").fill("demo@loop.local");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(ring(page)).toHaveAccessibleName("5 of 7 habits done");
    await expect(page.getByRole("heading", { name: HEADLINE })).toHaveCount(0);
  });

  test("a session that has run out leads to the login page", async ({ page, context }) => {
    await context.addCookies([{ name: "loop_session", value: "gone", url: "http://localhost:3000" }]);
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("it has one address", async ({ page }) => {
    await page.goto("/welcome");
    await expect(page).toHaveURL("http://localhost:3000/");
    await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  });

  test("opened from the installed app, it goes to the login page", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("visitors can tick habits, count and time, and nothing is sent", async ({ page }) => {
    const writes: string[] = [];
    page.on("request", (r) => { if (r.method() !== "GET") writes.push(r.url()); });
    await page.goto("/");
    const demo = page.getByRole("region", { name: "Try Loop" });
    await expect(ring(page)).toHaveAccessibleName("2 of 4 habits done");
    await expect(demo.getByText("8 day streak")).toBeVisible();
    await demo.getByRole("checkbox", { name: "Mark Walk after lunch done" }).click();
    await expect(ring(page)).toHaveAccessibleName("3 of 4 habits done");
    await expect(demo.getByText("9 day streak")).toBeVisible();
    await demo.getByRole("checkbox", { name: "Mark Write a journal entry done" }).click();
    await expect(demo.getByRole("heading", { name: "That’s the whole day." })).toBeVisible();

    await page.getByRole("button", { name: "One more for Push-ups" }).click();
    await expect(page.getByRole("textbox", { name: "Amount for Push-ups" })).toHaveValue("19");
    await page.getByRole("button", { name: "Start Read" }).click();
    await expect(page.getByText("12:01 / 20 min")).toBeVisible();
    await page.getByRole("button", { name: "Pause Read" }).click();
    expect(writes).toEqual([]);
  });

  for (const [locale, texts] of [["hi-IN", hi], ["te-IN", te]] as const) {
    test(`it is in the browser's language (${locale}) and can be switched to English`, async ({ browser }) => {
      const context = await browser.newContext({ locale });
      const page = await context.newPage();
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: texts[HEADLINE] })).toBeVisible();
      await expect(page).toHaveTitle(`Loop – ${texts["A calm habit tracker"]}`);
      await page.getByRole("button", { name: "English" }).click();
      await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
      await context.close();
    });
  }
});
