import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "loop_session"; // set by the API (src/lib/cookies.ts there)

/**
 * "/" is Today for someone with a sign-in cookie and the landing page (app/welcome) for everyone else. It is decided here, before
 * anything is sent, so visitors don't wait for the API and people who are signed in never see the landing page flash by. A cookie
 * that has run out still opens the app, which then sends them to log in.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/welcome") return NextResponse.redirect(new URL("/", request.url)); // one address for the page
  // With the API on its own address, its cookie may not be sent here, so its absence says nothing: leave it to the app.
  if (process.env.API_MODE === "direct" || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/welcome", request.url));
}

export const config = { matcher: ["/", "/welcome"] };
