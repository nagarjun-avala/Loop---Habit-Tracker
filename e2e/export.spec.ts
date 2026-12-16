import fs from "node:fs";
import { alert, expect, TODAY, test } from "./support/test";

test.describe("data export", () => {
  test("JSON downloads one file with the account's habits and check-ins", async ({ signedIn: page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Your data" })).toBeVisible();
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe(`loop-export-${TODAY}.json`);
    const data = JSON.parse(fs.readFileSync((await download.path())!, "utf8"));
    expect(data.format).toBe("loop-export");
    expect(data.habits.map((h: { name: string }) => h.name)).toContain("Read 20 pages");
    expect(data.checkIns.length).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "Download JSON" })).toBeEnabled();
  });

  test("CSV downloads as a ZIP", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    expect((await downloading).suggestedFilename()).toBe(`loop-export-${TODAY}.zip`);
  });

  test("a failed export says so and can be tried again", async ({ signedIn: page, mock }) => {
    await page.goto("/settings");
    await mock.configure({ failNext: [{ method: "GET", match: "/me/export" }] });
    await page.getByRole("button", { name: "Download JSON" }).click();
    await expect(alert(page)).toContainText("Couldn’t prepare your download");
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await downloading).suggestedFilename()).toBe(`loop-export-${TODAY}.json`);
  });
});
