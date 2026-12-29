import type { Page } from "@playwright/test";
import { expect, openToday, ring, test } from "./support/test";

// Layout checks at laptop and desktop sizes. They exist because the Habits page once squeezed every name down to a letter or
// two (three narrow columns), and the sidebar once floated away from the edge of wide screens.

const PAGES = [
  { name: "Today", path: "/", ready: (p: Page) => ring(p) },
  { name: "Habits", path: "/habits", ready: (p: Page) => p.getByText("8 habits") },
  { name: "Analytics", path: "/analytics", ready: (p: Page) => p.getByRole("heading", { name: "By habit" }) },
  { name: "Settings", path: "/settings", ready: (p: Page) => p.getByRole("heading", { name: "Daily reminder" }) },
];

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [1024, 1280, 1440, 1920]) {
  test.describe(`${width}px wide`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the sidebar sits flush with the screen edge and the page is centred and capped", async ({ signedIn: page }) => {
      await openToday(page);
      const sidebar = (await page.locator("aside").first().boundingBox())!;
      expect(sidebar.x).toBe(0);
      expect(sidebar.height).toBeGreaterThanOrEqual(890); // full height
      const content = (await page.getByRole("main").locator("> div").first().boundingBox())!;
      expect(content.width).toBeLessThanOrEqual(1201);
      const leftGap = content.x - (sidebar.x + sidebar.width);
      const rightGap = width - (content.x + content.width);
      expect(Math.abs(leftGap - rightGap), "content is centred in the space beside the sidebar").toBeLessThanOrEqual(2);
    });

    for (const p of PAGES) {
      test(`${p.name} fits the screen width`, async ({ signedIn: page }) => {
        await page.goto(p.path);
        await expect(p.ready(page)).toBeVisible();
        expect(await sideways(page)).toBeLessThanOrEqual(0);
      });
    }

    test("Habits: no name is ever cut off, and the headings line up with their columns", async ({ signedIn: page }) => {
      await page.goto("/habits");
      await expect(page.getByText("8 habits")).toBeVisible();

      const cutOff = await page.locator("li p.text-base").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(cutOff, "names that are cut off").toEqual([]);

      // the right edge of the "Streak" heading matches the right edge of every streak below it
      const heading = (await page.getByText("Streak", { exact: true }).first().boundingBox())!;
      const rights = await page.locator("li p.text-success").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().right)));
      expect(rights).toHaveLength(8);
      rights.forEach((r) => expect(Math.abs(r - (heading.x + heading.width))).toBeLessThanOrEqual(1));
    });

    test("Habits: extra columns appear only when there is room", async ({ signedIn: page }) => {
      await page.goto("/habits");
      await expect(page.getByText("8 habits")).toBeVisible();
      const dots = await page.locator("li").first().locator("span.rounded-full").locator("visible=true").count();
      await expect(page.getByText("How often", { exact: true }).first()).toBeVisible(); // from 1024px up
      if (width >= 1280) {
        expect(dots).toBe(7);
        await expect(page.getByText("Last 7 days", { exact: true }).first()).toBeVisible();
      } else {
        expect(dots).toBe(0);
      }
    });

    test("Settings: the cards sit two across", async ({ signedIn: page }) => {
      await page.goto("/settings");
      const top = async (name: string) => (await page.getByRole("heading", { name }).boundingBox())!.y;
      await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
      expect(Math.abs((await top("Profile")) - (await top("Appearance")))).toBeLessThan(2);
      expect(Math.abs((await top("Language and region")) - (await top("Daily reminder")))).toBeLessThan(2);
    });

    test("Analytics: the week chart and the heatmap are the same height", async ({ signedIn: page }) => {
      await page.goto("/analytics");
      await expect(page.getByRole("heading", { name: "Consistency" })).toBeVisible();
      const card = (name: string) => page.getByRole("heading", { name }).locator("xpath=ancestor::div[contains(@class,'rounded-3xl')][1]");
      // measured until the page settles: cards further down (Money) load on their own and can move things once
      await expect.poll(async () => {
        const [a, b] = [(await card("This week").boundingBox())!, (await card("Consistency").boundingBox())!];
        return Math.abs(a.height - b.height);
      }).toBeLessThanOrEqual(2);
    });
  });
}

// At tablet widths the sidebar is there but the room is not: the streak dots once ran over the habit names on Today.
for (const width of [768, 820, 1024, 1180, 1280]) {
  test.describe(`Today's habits at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("every name has room and every row stays inside its card", async ({ signedIn: page, request }) => {
      await request.post("http://localhost:4000/__test/habits-seed", { data: {} });
      await request.post("http://localhost:4000/__test/break-seed", { data: {} });
      await openToday(page);
      await expect(page.getByText("No sugary drinks")).toBeVisible();
      const rows = await page.locator("#panel-habits li").filter({ has: page.locator("p.text-base") }).evaluateAll((els) =>
        els.map((li) => {
          const name = li.querySelector("p.text-base")!;
          return { name: name.textContent, lines: Math.round(name.getBoundingClientRect().height / 24), over: Math.max(li.scrollWidth - li.clientWidth, name.scrollWidth - name.clientWidth) };
        })
      );
      expect(rows.length).toBeGreaterThan(8);
      expect(rows.filter((r) => r.lines > 2 || r.over > 0)).toEqual([]);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    });
  });
}
