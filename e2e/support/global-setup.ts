/** Opens every page once so the dev server compiles them before the tests start timing anything. */
export default async function globalSetup() {
  const pages = ["/login", "/register", "/forgot-password", "/", "/habits", "/analytics", "/settings", "/verify-email", "/reset-password", "/confirm-email-change", "/unsubscribe", "/review", "/join", "/privacy"];
  for (const p of pages) {
    try {
      await fetch(`http://localhost:3000${p}`);
    } catch {
      /* the web server is already up by now; a failure here only makes the first test slower */
    }
  }
}
