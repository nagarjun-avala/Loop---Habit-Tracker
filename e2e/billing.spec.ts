import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./support/test";

const MOCK = "http://localhost:4000";
const setBilling = (request: APIRequestContext, data: Record<string, unknown>) => request.post(`${MOCK}/__test/billing`, { data });

/**
 * Stands in for Razorpay Checkout (checkout.razorpay.com): opening it "pays" at once with the signature the mock API accepts,
 * or, with window.__rzp = "dismiss" / "fail", closes or fails like the real window would.
 */
async function fakeCheckout(page: Page) {
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.Razorpay = function (o) {
        var failed = [];
        window.__rzpOptions = o;
        return {
          on: function (e, fn) { if (e === "payment.failed") failed.push(fn); },
          open: function () {
            setTimeout(function () {
              if (window.__rzp === "dismiss") return o.modal.ondismiss();
              if (window.__rzp === "fail") return failed.forEach(function (fn) { fn({ error: { description: "Your bank declined the payment." } }); });
              o.handler({ razorpay_payment_id: "pay_mock", razorpay_subscription_id: o.subscription_id, razorpay_signature: "sig_ok" });
            }, 50);
          },
        };
      };`,
    }),
  );
}

const planCard = (page: Page) => page.locator("#plan");

test.describe("Loop Plus", () => {
  test("while everyone has Plus, the card says so and there is nothing to buy", async ({ signedIn: page }) => {
    await page.goto("/settings");
    const card = planCard(page);
    await expect(card.getByText("Everyone has Plus for now. Nothing to pay.")).toBeVisible();
    await expect(card.getByRole("button", { name: /Get Plus|Keep Plus/ })).toHaveCount(0);
  });

  test("a trial can be kept by paying yearly in Razorpay's window", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "trial" });
    await fakeCheckout(page);
    await page.goto("/settings");
    const card = planCard(page);
    await expect(card.getByText("Loop Plus trial")).toBeVisible();
    await expect(card.getByText("9 days left")).toBeVisible();
    await card.getByRole("button", { name: "Keep Plus" }).click();

    const dialog = page.getByRole("dialog", { name: "Get Loop Plus" });
    await expect(dialog.getByRole("radio", { name: /Yearly/ })).toHaveAttribute("aria-checked", "true");
    await expect(dialog.getByText("Save 33%")).toBeVisible();
    await dialog.getByRole("button", { name: "Continue to payment · ₹799" }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { __rzpOptions: { subscription_id: string; key: string } }).__rzpOptions)).toMatchObject({ subscription_id: "sub_mock1", key: "rzp_test_mock" });

    await expect(card.getByText("Loop Plus", { exact: true })).toBeVisible();
    await expect(card.getByText(/Yearly · ₹799 a year · renews/)).toBeVisible();
    await expect(card.getByText("Receipts are emailed by Razorpay after each payment.")).toBeVisible();
  });

  test("monthly can be picked, and closing Razorpay's window changes nothing", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "free" });
    await fakeCheckout(page);
    await page.goto("/settings");
    const card = planCard(page);
    await expect(card.getByText("Free", { exact: true })).toBeVisible();
    await card.getByRole("button", { name: "Get Plus" }).click();
    const dialog = page.getByRole("dialog", { name: "Get Loop Plus" });
    await dialog.getByRole("radio", { name: /Monthly/ }).click();

    await page.evaluate(() => ((window as unknown as { __rzp: string }).__rzp = "dismiss"));
    await dialog.getByRole("button", { name: "Continue to payment · ₹99" }).click();
    await expect(dialog.getByRole("button", { name: "Continue to payment · ₹99" })).toBeEnabled();
    await expect(dialog.getByRole("alert")).toHaveCount(0);

    await page.evaluate(() => ((window as unknown as { __rzp: string }).__rzp = "fail"));
    await dialog.getByRole("button", { name: "Continue to payment · ₹99" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Your bank declined the payment.");

    await page.evaluate(() => ((window as unknown as { __rzp: string }).__rzp = "ok"));
    await dialog.getByRole("button", { name: "Continue to payment · ₹99" }).click();
    await expect(dialog).toBeHidden();
    await expect(card.getByText(/Monthly · ₹99 a month · renews/)).toBeVisible();
  });

  test("Plus can switch period and be cancelled, staying on until the period ends", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "plus", period: "year" });
    await page.goto("/settings");
    const card = planCard(page);
    await card.getByRole("button", { name: "Switch to monthly" }).click();
    await expect(page.getByRole("dialog")).toContainText("From your next renewal you’ll pay ₹99 a month.");
    await page.getByRole("dialog").getByRole("button", { name: "Switch" }).click();
    await expect(card.getByText(/monthly from then/)).toBeVisible();
    await card.getByRole("button", { name: "Stay yearly" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Keep it" }).click();
    await expect(card.getByText(/monthly from then/)).toHaveCount(0);

    await card.getByRole("button", { name: "Cancel Plus" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm).toContainText("then your account moves to Free. Nothing is deleted.");
    await confirm.getByRole("button", { name: "Cancel Plus" }).click();
    await expect(card.getByText(/Yearly · ends .*You won’t be charged again\./)).toBeVisible();
    await expect(card.getByRole("button", { name: "Cancel Plus" })).toHaveCount(0);
  });

  test("a UPI plan that can't switch says why", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "plus", period: "month", upi: true });
    await page.goto("/settings");
    await planCard(page).getByRole("button", { name: "Switch to yearly" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Switch" }).click();
    await expect(page.getByText("Plans paid with UPI Autopay can’t switch period.", { exact: false })).toBeVisible();
  });

  test("on Free, the year in analytics shows a Plus tag and explains Plus instead of switching", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "free" });
    await page.goto("/analytics");
    const ranges = page.getByRole("radiogroup", { name: "Habits range" });
    const year = ranges.getByRole("radio", { name: /Year/ });
    await expect(year).toContainText("Plus");
    await year.click();
    await expect(year).toHaveAttribute("aria-checked", "false");
    const note = page.getByRole("note");
    await expect(note).toContainText("A year of analytics comes with Loop Plus.");
    await note.getByRole("button", { name: "Not now" }).click();
    await expect(note).toHaveCount(0);

    await year.click();
    await page.getByRole("note").getByRole("link", { name: "See plans" }).click();
    await page.waitForURL("**/settings#plan");
    await expect(planCard(page).getByRole("button", { name: "Get Plus" })).toBeInViewport();
  });

  test("with Plus, the year has no tag and opens", async ({ signedIn: page, request }) => {
    await setBilling(request, { mode: "trial" });
    await page.goto("/analytics");
    const year = page.getByRole("radiogroup", { name: "Habits range" }).getByRole("radio", { name: /Year/ });
    await expect(year).toHaveText("Year");
    await year.click();
    await expect(year).toHaveAttribute("aria-checked", "true");
  });

  test("on Free, the fuller water calculator shows a Plus tag and can't be turned on", async ({ signedIn: page, request }) => {
    await request.post(`${MOCK}/__test/water-seed`);
    await setBilling(request, { mode: "free" });
    await page.goto("/settings");
    const toggle = page.getByRole("switch", { name: "Fuller calculator" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("note")).toContainText("The fuller calculator comes with Loop Plus.");
    await expect(page.getByLabel("Usual temp (°C)")).toHaveCount(0);
  });
});
