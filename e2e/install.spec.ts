import { expect, test } from "./support/test";


test.describe("installable app", () => {
  test("serves a manifest with the app's name and icons", async ({ page }) => {
    const res = await page.request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m).toMatchObject({ name: "Loop", short_name: "Loop", start_url: "/", display: "standalone" });
    expect(m.icons.map((i: { purpose: string }) => i.purpose)).toEqual(["any", "any", "maskable"]);
    for (const icon of m.icons) {
      const img = await page.request.get(icon.src);
      expect(img.ok(), icon.src).toBe(true);
      expect(img.headers()["content-type"]).toContain("image/png");
    }
    for (const path of ["/sw.js", "/offline.html"]) expect((await page.request.get(path)).ok(), path).toBe(true);
  });

  test("the page links the manifest and the iPhone home-screen settings", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Loop");
  });

  test("the Settings card is hidden where the browser can't install", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Install Loop" })).toHaveCount(0);
  });

  test("when the browser offers install, the button opens its prompt", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & Record<string, unknown>;
      e.prompt = async () => { (window as unknown as { prompted: boolean }).prompted = true; };
      e.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(e);
    });
    await page.getByRole("button", { name: "Install Loop" }).click();
    expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
    await expect(page.getByText("Loop is installed on this device")).toBeVisible();
    await expect(page.getByRole("button", { name: "Install Loop" })).toHaveCount(0);
  });

  test("on iPhone, the card shows the Share menu steps", async ({ signedIn: page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
    });
    await page.goto("/settings");
    const steps = page.getByRole("list", { name: "How to install on iPhone or iPad" });
    await expect(steps.getByRole("listitem")).toHaveText(["1Tap Share in Safari’s toolbar", "2Choose Add to Home Screen", "3Tap Add"]);
    await expect(page.getByText("You’ll sign in once more inside the app.")).toBeVisible();
  });

  test("opened from the installed app, the card says it's installed", async ({ signedIn: page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    await page.goto("/settings");
    await expect(page.getByText("Loop is installed on this device")).toBeVisible();
  });

  test("losing the connection shows the offline bar until it's back", async ({ signedIn: page, context }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const bar = page.getByRole("status").filter({ hasText: "Offline" });
    await expect(bar).toHaveCount(0);
    await context.setOffline(true);
    await expect(bar).toHaveText("Offline. Changes won’t save until you’re back.");
    await context.setOffline(false);
    await expect(bar).toHaveCount(0);
  });
});
