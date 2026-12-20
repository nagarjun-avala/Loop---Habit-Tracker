import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";

// The stand-in API's today is Sunday 22 November 2026; the demo account has "Read 20 pages" among its habits.
const csv = (text: string) => ({ name: "habits.csv", mimeType: "text/csv", buffer: Buffer.from(text) });

async function openImport(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  return page.getByRole("dialog", { name: "Import habits" });
}

test.describe("import", () => {
  test("a CSV is previewed, matched by name, and imported", async ({ signedIn: page }) => {
    const dialog = await openImport(page);
    await dialog.getByLabel("Choose a file to import").setInputFiles(csv("date,habit,status\n2026-11-01,Floss,\n2026-11-02,Floss,done\n2026-11-03,Floss,skipped\n2026-10-01,Read 20 pages,\n2026-12-25,Floss,\n"));
    await expect(dialog.getByText("Spreadsheet · 2 habits")).toBeVisible();
    await expect(dialog.getByRole("combobox", { name: "What to do with Floss" })).toHaveValue("new");
    await expect(dialog.getByRole("combobox", { name: "What to do with Read 20 pages" }).locator("option:checked")).toHaveText("Merge into “Read 20 pages”");
    await expect(dialog.getByText(/2 habits with 3 days will be imported\. 1 row left out/)).toBeVisible();
    await dialog.getByRole("button", { name: "Import 2 habits" }).click();

    const done = page.getByRole("dialog", { name: "Import finished" });
    await expect(done.getByText("New habits")).toBeVisible();
    await expect(done.getByText("Habits merged")).toBeVisible();
    await done.getByRole("button", { name: "Done" }).click();
    await page.goto("/habits");
    await expect(page.getByText("Floss", { exact: true })).toBeVisible();
  });

  test("a habit can be left out or added as new instead of merged", async ({ signedIn: page }) => {
    const dialog = await openImport(page);
    await dialog.getByLabel("Choose a file to import").setInputFiles(csv("date,habit\n2026-11-01,Floss\n2026-11-01,Read 20 pages\n"));
    await dialog.getByRole("checkbox", { name: "Import Floss" }).uncheck();
    await dialog.getByRole("combobox", { name: "What to do with Read 20 pages" }).selectOption("new");
    await expect(dialog.getByText("1 habit with 1 day will be imported.")).toBeVisible();
    await dialog.getByRole("button", { name: "Import 1 habit" }).click();
    await page.getByRole("dialog", { name: "Import finished" }).getByRole("button", { name: "Done" }).click();
    await page.goto("/habits");
    await expect(page.getByText("Read 20 pages", { exact: true })).toHaveCount(2);
    await expect(page.getByText("Floss", { exact: true })).toHaveCount(0);
  });

  test("a file Loop can't read says why", async ({ signedIn: page }) => {
    const dialog = await openImport(page);
    await dialog.getByLabel("Choose a file to import").setInputFiles(csv("when,what\n2026-11-01,Floss\n"));
    await expect(dialog.getByRole("alert")).toContainText("“date” and “habit” columns");
    await expect(dialog.getByRole("button", { name: "Import", exact: true })).toBeDisabled();
  });

  test("the CSV template can be downloaded", async ({ signedIn: page }) => {
    const dialog = await openImport(page);
    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download the template" }).click();
    expect((await download).suggestedFilename()).toBe("loop-import-template.csv");
  });
});
