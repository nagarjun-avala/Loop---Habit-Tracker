import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests for the web app. They run the real app against a stand-in API (e2e/mock-api), so no database is needed.
 *   npx playwright install chromium   (once)
 *   npm run test:e2e
 *
 * "desktop" runs the feature tests; "phone" runs the layout tests at phone sizes.
 */
const chromium = process.env.PLAYWRIGHT_CHROMIUM_PATH; // optional: use a browser you already have

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Each test resets the stand-in API, so tests don't depend on each other. fullyParallel lets --shard split by test
  // rather than by file, which keeps the parts evenly sized. Tests still run one at a time.
  fullyParallel: true,
  workers: 1, // the stand-in API holds one shared state, reset before every test
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./e2e/support/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    // the demo account's time zone, so the "your device is in another time zone" banner only shows in the tests about it
    timezoneId: "Asia/Kolkata",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block", // the built app would register one; the tests run without, so a saved file never hides a change
    launchOptions: chromium ? { executablePath: chromium } : {},
  },
  projects: [
    { name: "desktop", testIgnore: /mobile-layout/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "phone", testMatch: /mobile-layout/, use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
  ],
  webServer: [
    { command: "node e2e/mock-api/server.mjs", url: "http://localhost:4000/__test/config", reuseExistingServer: !process.env.CI, timeout: 30_000 },
    // API_ORIGIN makes the app forward /api/v1 to the stand-in, exactly as it does to your real API in production.
    // On GitHub the tests use the built app: all of them run in one job, and built pages open much faster than the dev server's.
    { command: process.env.CI ? "npm run build && npm start" : "npm run dev", url: "http://localhost:3000/login", env: { API_ORIGIN: "http://localhost:4000", NEXT_PUBLIC_OPERATOR_NAME: "Test Operator", NEXT_PUBLIC_CONTACT_EMAIL: "hello@example.com", NEXT_PUBLIC_CONTACT_ADDRESS: "1 Test Street, Bengaluru, Karnataka 560001, India" }, reuseExistingServer: !process.env.CI, timeout: 300_000 },
  ],
});
