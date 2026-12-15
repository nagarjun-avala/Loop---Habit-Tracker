import { checkbox, expect, openToday, test, TODAY } from "./support/test";

// A tab left open past midnight must not keep showing (and ticking off) yesterday.
test.describe("a tab left open past midnight", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("re-reads the habits once the day changes", async ({ signedIn: page }) => {
    await page.clock.install({ time: new Date(`${TODAY}T23:58:00+05:30`) });
    await openToday(page);

    const reread = page.waitForRequest((r) => r.method() === "GET" && new URL(r.url()).pathname === "/api/v1/habits");
    await page.clock.fastForward("03:00"); // past midnight; the tab checks once a minute
    await reread;
  });

  test("a tick saves to the day on screen, not the server's idea of today", async ({ signedIn: page }) => {
    await openToday(page);
    const box = checkbox(page, "Meditate for 10 minutes");
    const checked = await box.isChecked();
    const saved = page.waitForRequest((r) => /\/api\/v1\/habits\/[^/]+\/completions\//.test(r.url()));
    await box.click();
    expect(new URL((await saved).url()).pathname).toMatch(new RegExp(`/completions/${TODAY}$`));
    await expect(box).toBeChecked({ checked: !checked });
  });
});
