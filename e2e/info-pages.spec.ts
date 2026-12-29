import { expect, test } from "./support/test";

const PAGES = [
  ["/about", "About Loop"],
  ["/pricing", "Pricing"],
  ["/contact", "Contact us"],
  ["/terms", "Terms and conditions"],
  ["/privacy", "Privacy policy"],
  ["/refunds", "Cancellation and refunds"],
] as const;

test.describe("about, pricing and policy pages", () => {
  for (const [path, title] of PAGES) {
    test(`${path} opens signed out and links to the others`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "About Loop" });
      for (const [href] of PAGES) await expect(nav.locator(`a[href="${href}"]`)).toBeVisible();
      await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    });
  }

  test("contact shows who runs Loop and how to reach them", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("main").getByText("Test Operator")).toBeVisible();
    await expect(page.getByRole("link", { name: "hello@example.com" })).toHaveAttribute("href", "mailto:hello@example.com");
    await expect(page.getByText("1 Test Street, Bengaluru, Karnataka 560001, India")).toBeVisible();
  });

  test("pricing and refunds state the prices, trial and refund window", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByText("₹99")).toBeVisible();
    await expect(page.getByText(/or ₹799 a year/)).toBeVisible();
    await page.goto("/refunds");
    await expect(page.getByText(/ask within 7 days of your first Plus payment/)).toBeVisible();
    await expect(page.getByText(/14 days of Plus once/)).toBeVisible();
  });

  test("the sign-in page links to them", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("navigation", { name: "About Loop" }).getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  });

  test("signed in, they stay open and Settings links to them", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await page.getByRole("navigation", { name: "About Loop" }).getByRole("link", { name: "Terms" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Terms and conditions" })).toBeVisible();
  });
});

test("the policies opened from the phone app lead to no page with prices", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(`${path}?view=app`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const links = await page.getByRole("link").evaluateAll((all) => all.map((a) => a.getAttribute("href") ?? ""));
    expect(links.filter((href) => !/^(#|mailto:|\/(privacy|terms)\?view=app$)/.test(href))).toEqual([]);
    await page.goto(path);
    await expect(page.getByRole("link", { name: "Pricing", exact: true })).toBeVisible();
  }
});
