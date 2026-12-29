import { expect, test as base, type Page } from "@playwright/test";

const MOCK = "http://localhost:4000";
/** The stand-in API's fixed "today": a Sunday. */
export const TODAY = "2026-11-22";
export const GOOD_TOKEN = "good-token-0123456789abcdef";

interface Mock {
  /** Make the next matching request fail with a 500, or make the browser refuse the sign-in cookie. */
  configure: (config: { blockCookie?: boolean; failNext?: { method: string; match: string }[] }) => Promise<void>;
}

export const test = base.extend<{ mock: Mock; signedIn: Page; reset: void }>({
  // every test starts from the same data
  reset: [
    async ({ request }, use) => {
      await request.post(`${MOCK}/__test/reset`);
      await use();
    },
    { auto: true },
  ],
  mock: async ({ request }, use) => {
    await use({ configure: async (config) => void (await request.post(`${MOCK}/__test/config`, { data: config })) });
  },
  // a page that is already signed in as the demo user
  signedIn: async ({ page, context, request }, use) => {
    const { token } = await (await request.post(`${MOCK}/__test/session`)).json();
    await context.addCookies([{ name: "loop_session", value: token, url: "http://localhost:3000" }]);
    await use(page);
  },
});

export { expect };

/** Today's progress ring ("5 of 7 habits done"). Its presence means the page has loaded. */
export const ring = (page: Page) => page.getByRole("img", { name: /habits done/ });

export async function openToday(page: Page, tab?: "tasks" | "mood" | "period" | "water" | "sleep" | "money") {
  await page.goto("/");
  await expect(ring(page)).toBeVisible();
  if (tab) await openTab(page, tab);
}

/** Open one of the tabs on Today or Analytics. */
export async function openTab(page: Page, tab: "habits" | "tasks" | "mood" | "period" | "water" | "sleep" | "money") {
  await page.locator(`#tab-${tab}`).click();
  await expect(page.locator(`#panel-${tab}`)).toBeVisible();
}

/** A habit's check box on the Today page. */
export const checkbox = (page: Page, habit: string | RegExp) => page.getByRole("checkbox", { name: typeof habit === "string" ? new RegExp(habit) : habit });

/** An error or notice message on the page (ignoring Next.js's own invisible route announcer, which is also role="alert"). */
export const alert = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');
