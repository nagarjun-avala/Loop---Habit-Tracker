import { expect, openToday, test } from "./support/test";

const MOCK = "http://localhost:4000";
const banner = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Time zone" });
const accountZone = async (request: import("@playwright/test").APIRequestContext, page: import("@playwright/test").Page) => {
  const cookie = (await page.context().cookies()).find((c) => c.name === "loop_session")!;
  return (await (await request.get(`${MOCK}/api/v1/me`, { headers: { cookie: `loop_session=${cookie.value}` } })).json()).timezone as string;
};

test.describe("a device in the account's time zone", () => {
  test("shows no time zone banner", async ({ signedIn: page }) => {
    await openToday(page);
    await expect(banner(page)).toHaveCount(0);
  });
});

test.describe("a device in another time zone", () => {
  test.use({ timezoneId: "Europe/London" });

  test("never changes the account's time zone by itself", async ({ signedIn: page, request }) => {
    await openToday(page);
    await expect(banner(page)).toContainText("London");
    await expect(banner(page)).toContainText("Kolkata");
    expect(await accountZone(request, page)).toBe("Asia/Kolkata");
  });

  test("'Switch' moves the account to this device's zone", async ({ signedIn: page, request }) => {
    await openToday(page);
    await banner(page).getByRole("button", { name: "Switch to London" }).click();
    await expect(banner(page)).toHaveCount(0);
    expect(await accountZone(request, page)).toBe("Europe/London");
  });

  test("'Keep' hides it on this device and keeps the account's zone", async ({ signedIn: page, request }) => {
    await openToday(page);
    await banner(page).getByRole("button", { name: "Keep Kolkata" }).click();
    await expect(banner(page)).toHaveCount(0);
    await page.reload();
    await openToday(page);
    await expect(banner(page)).toHaveCount(0);
    expect(await accountZone(request, page)).toBe("Asia/Kolkata");
  });
});
