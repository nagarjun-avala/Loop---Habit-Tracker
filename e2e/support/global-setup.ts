/** Opens every page once so the dev server compiles them before the tests start timing anything. */
export default async function globalSetup() {
  const pages = ["/login", "/register", "/forgot-password", "/", "/habits", "/analytics", "/settings", "/verify-email", "/reset-password", "/confirm-email-change", "/unsubscribe", "/review", "/join", "/privacy"];
  // "/" is a different page with and without a sign-in cookie
  const visits = [...pages.map((p) => ({ p, cookie: "loop_session=none" })), { p: "/", cookie: "" }];
  for (const { p, cookie } of visits) {
    try {
      await fetch(`http://localhost:3000${p}`, { headers: { cookie } });
    } catch {
      /* the web server is already up by now; a failure here only makes the first test slower */
    }
  }
}
