import { expect, ring, test } from "./support/test";

// Hold a request until the test lets it go, so the loading states can be looked at.
async function hold(page: import("@playwright/test").Page, url: string | RegExp) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(url, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

test.describe("while data loads", () => {
  test("the Loop mark shows while we check who you are, then the app", async ({ signedIn: page }) => {
    const release = await hold(page, "**/api/v1/me");
    await page.goto("/");
    await expect(page.getByRole("status").filter({ hasText: "Getting your day ready" })).toBeVisible();
    release();
    await expect(ring(page)).toBeVisible();
    await expect(page.getByText("Getting your day ready")).toHaveCount(0);
  });

  for (const [name, path, what] of [
    ["Today", "/", "today’s habits"],
    ["Habits", "/habits", "your habits"],
    ["Analytics", "/analytics", "analytics"],
    ["Settings", "/settings", "settings"],
    ["Weekly review", "/review", "your week"],
  ] as const) {
    test(`${name} shows its own placeholder, then the page`, async ({ signedIn: page }) => {
      const release = await hold(page, /\/api\/v1\/habits$/);
      await page.goto(path);
      await expect(page.getByRole("status").filter({ hasText: `Loading ${what}` })).toBeAttached();
      await expect(page.locator("main")).toHaveAttribute("aria-busy", "true");
      // the page's own empty state, which exists for a moment underneath, is never shown
      await expect(page.getByText("No habits yet")).toBeHidden();
      release();
      await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
      await expect(page.getByRole("status").filter({ hasText: `Loading ${what}` })).toHaveCount(0);
    });
  }

  test("the history page shows a placeholder with a working back link", async ({ signedIn: page }) => {
    await page.goto("/analytics");
    const href = await page.locator('main a[href^="/habits/"]').first().getAttribute("href");
    const release = await hold(page, /\/history/);
    await page.goto(href!);
    await expect(page.getByRole("status").filter({ hasText: "Loading this habit’s history" })).toBeAttached();
    await expect(page.getByRole("link", { name: "Analytics" }).last()).toBeVisible();
    release();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("with reduced motion, nothing moves", async ({ signedIn: page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const release = await hold(page, /\/api\/v1\/habits$/);
    await page.goto("/analytics");
    const block = page.locator(".skeleton").first();
    await expect(block).toBeAttached();
    expect(await block.evaluate((el) => getComputedStyle(el, "::after").display)).toBe("none");
    release();
  });
});
