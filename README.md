# Loop – Habit Tracker (front end)

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · shadcn/ui · next-themes

This is the web app. It needs the **Loop server** (separate project, `loop-server`) running.

```bash
# 1. start the server first (see loop-server/README.md), default http://localhost:4000
# 2. then here:
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
npm install
npm run dev                        # http://localhost:3000
npm run lint                       # ESLint (Next.js rules + TypeScript), also run in CI
```

Add the front end's origin to the server's `CORS_ORIGIN` (default `http://localhost:3000`).

## Run it with Docker
The server's repository has a `compose.yaml` that runs MongoDB, the server and this app together. Clone both next to each other, then in the
server's folder run `docker compose up --build` and open http://localhost:3000. Its README has the details.

The image on its own: `docker build --build-arg API_ORIGIN=https://your-api.example.com -t loop-web .`, then `docker run -p 3000:3000 loop-web`.
Vercel still builds this as a Next.js project and ignores the `Dockerfile`. Don't rename it to `Dockerfile.vercel`: that name switches Vercel to it.

## Pages
- `/` signed out: the landing page (`app/welcome`, `components/landing/`), with parts of Loop to try; nothing on it is saved. `middleware.ts` picks it when there is no sign-in cookie, so signed-in people never see it. The installed app goes to login instead, and so does everyone with `API_MODE=direct`, where the cookie can't be seen. `app/welcome/opengraph-image.png` is the picture on shared links.
- `/login`, `/register`, `/forgot-password`: for signed-out visitors. Other pages of the app redirect to login until you are signed in.
- `/reset-password`, `/verify-email`, `/confirm-email-change` and `/unsubscribe` (each with `?token=…`; the weekly email's stop link adds `list=weekly`): where the links in emails land (work signed in or out).
- `/` Today: check off habits (saved instantly, rolled back if the server says no), add habits. Tap any earlier day in the week strip (arrows move between weeks) to see and fix that day. Tabs under the strip hold Habits, To-dos, Mood, Water, Sleep and Money; the open one is in the address (`?tab=water`). The "This week" card compares with the same days last week.
- `/analytics` Analytics: a tab each for Habits (week bars, 12-week heatmap, overview stats, trends, per-habit rates), Mood, Water, Sleep and Money (all from the server). `?tab=` opens one directly, and a tab with nothing logged says where to start.
- `/review` Weekly review: one week of habits, sleep, water, mood, to-dos and money against the week before, with what went well, what to keep an eye on, and one focus for the week. Opened from Today ("Your week", on the first three days of a new week until opened or closed), Analytics and Settings; it has no tab of its own. `?week=` is any day in the week. The figures and highlights come from the server; `lib/review.ts` words them.
- `/habits` Habits: edit or delete habits, and open a habit's month calendar to fix any day since it was created. A habit can have its own reminder times ("Remind me" in its form, up to 5); it is then emailed at those times instead of being in the daily reminder.
- `/settings` Settings: name, theme, daily reminder (email, at your chosen time), plus Account (change email, change password, log out, delete account). Your days and reminders follow the account's time zone. If this device is in a different one, a banner offers to switch (or keep), so a second device or a VPN never changes it silently.

## Schedules
Each habit is **every day**, **certain days** (e.g. weekdays), or **N times a week**. A habit counts on a day if it was expected or you did it anyway,
so rest days never look like misses: "Not scheduled today" habits are dimmed and left out of the ring, "N a week" habits show "2 of 3 this week" and only
count as to-dos once you're running out of days, and streaks count scheduled days (or weeks that hit the target). The rules are computed on the server
(`loop-server/src/lib/schedule.ts`); this app just shows them. Pick a schedule in the Add/Edit habit dialog (`components/habits/schedule-picker.tsx`).

**Habits without a time ("Anytime").** In the Add/Edit dialog, switch **Set a time** off and the time choices disappear: the habit has no time, no time of day, and sits in an
**Anytime** group after Morning, Afternoon and Evening. It keeps every repeat option (every day, chosen days, or N times a week), counts toward the day like any other habit,
and is included, by name, in the daily reminder email when it still needs doing. The Habits page only shows an Anytime card once you have one.

## Sign-in
The server keeps you signed in with an `httpOnly` session cookie, so no token is stored in the page.
Use the same host name for the front end and API in development (both `localhost`), or the browser treats them as
different sites and drops the cookie. With the server's demo seed you can sign in as `demo@loop.local` / `password123`.

## Email links
The server emails a verification link at sign-up and a reset link on request (via Resend). Links open these pages, which
call the API with the token. A banner at the top of the app asks unverified users to verify and lets them resend the email.

## Hosting the app and the API on different servers
Browsers only keep the sign-in cookie of a site you are actually on. If the app is at `my-app.vercel.app` and the API at `my-api.onrender.com` (or another
`*.vercel.app`), the API's cookie is a *third-party* cookie, which iPhones (every iOS browser) and many Android setups block. Desktop Chrome still allows it,
so the symptom is "login works on my laptop but not on phones": you sign in, then the app says your browser didn't keep the cookie.

**What this app does about it:** in production builds it forwards `/api/v1/*` to your API itself, so the browser only talks to the app's own address and the cookie
is first-party. You don't have to do anything special:

1. Set `NEXT_PUBLIC_API_URL=https://your-api.example.com/api/v1` (or `API_ORIGIN=https://your-api.example.com`) **before building** (on Vercel: Project → Settings →
   Environment Variables, then redeploy).
2. On the API server: `APP_URL` and `CORS_ORIGIN` = this app's exact address (e.g. `https://my-app.vercel.app`; comma-separate extra ones), `COOKIE_SAMESITE=lax`,
   `TRUST_PROXY=2`, and leave `API_URL` unset (browsers never call it directly).
3. Switching the API to another host (Render ↔ Vercel) means changing that one address and redeploying the app, since it is baked in at build time.

**Direct mode** (browser calls the API itself) is only for when both live under one parent domain, `app.example.com` + `api.example.com`: add `API_MODE=direct`.
Local development is always direct.

Run `npm run check:deploy` on the server to check the server's side. If login still fails, open DevTools → Network → the login request: you should see
`set-cookie: loop_session=…` on a request to **your app's own address** (`/api/v1/auth/login`). If the request goes to a different address, the app was built
without the setting above.
In local development use `localhost` for both (not `127.0.0.1` for one of them).

### About, pricing and policy pages

`/about`, `/pricing`, `/contact`, `/terms`, `/privacy` and `/refunds` are public (app/(info)), linked under the sign-in form and at the
bottom of Settings. Razorpay checks for them before it allows live payments. The contact details on them come from
`NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE` and `NEXT_PUBLIC_CONTACT_ADDRESS` (set on the host,
then rebuild); prices and the policy date live in `lib/site-info.ts`. Have the wording checked before relying on it.

## Installable app

Loop can be installed from the browser (Chrome, Edge, Samsung Internet, Android Chrome, and Safari on iPhone/iPad via Share → Add to Home Screen).
- `app/manifest.ts` (served as `/manifest.webmanifest`) and `public/icons/` (192, 512 and a maskable 512 cut from the mark, an L in one looping line).
- `public/sw.js`: a hand-written service worker, registered only in production builds (`components/pwa/service-worker.tsx`), so dev and
  the e2e tests run without one. It saves built files (`/_next/static`, icons), always loads pages from the network and shows
  `public/offline.html` when that fails, and never touches `/api`. Bump `VERSION` in it when its rules change.
- Settings has an "Install Loop" card (`components/settings/install-app.tsx`, state in `lib/install.ts`): a button where the browser offers
  install, the Share steps on iPhone/iPad, a tick when opened as the installed app, and nothing where install isn't possible.
- `components/layout/offline-bar.tsx` shows a bar while the device is offline. Check-ins need a connection; there is no offline queue.
- No push notifications yet.

## Tests
Browser tests run the real app in a real browser (Chromium) against a stand-in API (`e2e/mock-api`), so no database or server is needed:

```bash
npx playwright install chromium   # once
npm run test:e2e                  # everything (about 15 minutes with the dev server; faster after the first run)
npx playwright test --project=phone               # phone layouts only (320, 360 and 390 px wide)
npx playwright test --project=desktop auth habits  # chosen files
npm run test:e2e:ui               # watch them run
```
Set `PLAYWRIGHT_CHROMIUM_PATH` to use a browser you already have. A failed test leaves a screenshot and a trace in `test-results/`.

What they cover: signing in/out/up and the blocked-cookie message; ticking habits (with rollback when the server refuses); adding, editing and deleting habits with every
schedule type; fixing past days and a habit's month calendar; every email-link page; settings and account actions; an accessibility scan (WCAG A/AA) of every page in light
and dark; and **layout** checks (`mobile-layout`, `desktop-layout`): nothing runs off the screen at 320-1920 px, names are never cut off, columns line up, and tap targets are big
enough. Those layout checks exist because of real bugs found on real screens.

The stand-in API mirrors the real server's schedule rules, so a change to those rules (`loop-server/src/lib/schedule.ts`) should be mirrored in `e2e/mock-api/server.mjs`.
The tests don't replace tests of the real server and database: those live in `loop-server`.

## Layout
- **Page frame:** the sidebar is flush with the left edge and full height (from 768px; below that a bottom tab bar); the page itself is centred and capped at 1200px (`components/layout/app-shell.tsx`).
- **Phones:** the week strip gets the full width (its arrows sit in a row above), a habit's streak goes under its name, and stat cards are a 2x2 grid.
- **Habits page:** one full-width card per time of day, laid out as a table (`habit-columns.ts`). Columns appear as there is room: streak from 640px, "how often" from 1024px, "last 7 days" from 1280px.
- **Shared habits:** `components/shared/` and `lib/shared-context.tsx`. A habit is shared from Habits (640px and up), its history page or Settings; `/join?token=` is where the invite link leads, signed in or not. `lib/pending-invite.ts` brings someone back to the invite after signing in, signing up or verifying their email.
- **Settings:** two cards across from 1024px.

## Where things live
- `lib/auth-context.tsx`: who is signed in. `components/auth/`: login/register form and the gates that protect pages.
- Route groups: `app/(auth)` for login/register, `app/(app)` for everything that needs an account.
- `lib/api.ts`: tiny fetch client. `lib/use-api.ts`: GET hook that refetches after any change.
- `lib/habits-context.tsx`, `lib/settings-context.tsx`: server-backed state with optimistic updates.
- Theme colors are CSS variables in `app/globals.css` (`:root` and `.dark`).
- Add shadcn components with `npx shadcn@latest add <name>`.

## Languages

Loop is in English, Hindi and Telugu. People choose under Settings, Language and region; before signing in, at the foot of the log in and sign up pages (which start in the browser's language). An account's choice is saved with it, and existing accounts stay in English until someone changes it. What people type is never translated.

- English stays in the code and is also the key: `tr("Add habit")`, `trn(n, "{n} day", "{n} days")`, and `trx("Read our <a>terms</a>", {...})` for sentences with links or bold in them (`lib/i18n.ts`, `lib/i18n-rich.tsx`). The translations are in `messages/hi.json` and `messages/te.json`.
- **Every new text goes through one of these and gets a Hindi and a Telugu line.** `npm run i18n:check` lists what is missing or no longer used (CI runs it); `npm run i18n:check -- --fix` drops unused ones and sorts the files; missing lines are yours to write.
- Write whole sentences with `{placeholders}`, not pieces joined together: the word order differs. Values sent to the API stay in English; mark lists of them with `msgs(...)` and translate where they are shown.
- The same English word with two meanings gets a note after `##`, which English readers never see: `tr("Light##exercise")`.
- The API translates its own messages and emails. The app tells it the language with the `X-Loop-Language` header.
- Terms, Privacy and Refunds are in English only, and say so in the other languages.

## Time zone
The app sends the browser's time zone to the server at sign-up and after sign-in. Until it knows it, it shows **Asia/Kolkata (IST)**, which is also the server's default.
