# riderr-business

The Riderr developer portal for merchants. Online shops sign up here, get their API keys, set up pickup locations and webhooks, watch their deliveries and see what they owe Riderr.

It implements the backend's [DEVELOPER_PORTAL_API.md](../riderr-backend/DEVELOPER_PORTAL_API.md). Merchants' developers integrate with the Merchant API ([MERCHANT_API.md](../riderr-backend/MERCHANT_API.md)), which the portal links to as "Docs".

## Run it

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3001
```

| Variable | What it's for |
|---|---|
| `RIDERR_API_URL` | The Riderr backend, e.g. `https://riderr-backend.onrender.com` (`/api` is added if missing). Server-side only. That address is the default |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Maps JavaScript and Places APIs, for the map pickers. Without it, merchants type coordinates instead. Restrict it to the portal's domain |
| `NEXT_PUBLIC_MERCHANT_DOCS_URL` | Where merchants read MERCHANT_API.md. The sidebar "Docs" link is hidden when it's empty |

Run it as a Node server (`npm run build && npm start`, or a host such as Vercel). It can't be exported as static files, because the `/api` proxy and `proxy.ts` run on the server. It must be served over HTTPS in production: the session cookies are `Secure`.

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

## How it's built

Next.js 16 (App Router), React 19 and Tailwind 4, with the same brand colours as the Riderr website.

| Path | What's there |
|---|---|
| `app/api/[...path]/route.ts` | Same-origin proxy to the Riderr API (see Security) |
| `app/api/session/` | Whether there's a session (yes or no), and ending one |
| `proxy.ts` | Per-request CSP nonce, and redirects on the session cookie before any page renders |
| `lib/api.ts` | Browser API client: `{ success, data }` envelopes, `ApiError` with `code`, shared and cached GETs |
| `lib/auth.tsx` | Log in and out |
| `lib/portal.tsx` | The merchant account (`GET /merchant/account`) and the test/live switch, shared by every screen |
| `lib/useApi.ts` | Loads lists and pages, with page numbers that reset when filters change |
| `components/ui.tsx` | Buttons, fields, dialogs, and the show-once secret dialog for keys and webhook secrets |
| `components/LocationPicker.tsx` | Address search and a draggable pin (Google Maps) |
| `app/(auth)/` | Sign up, verify email, log in, forgot and reset password |
| `app/(portal)/` | Home checklist, API keys, pickup locations, webhooks and event log, deliveries, fee calculator, billing, business details |

The test/live switch is in the header and saved in the browser. Screens that show data add `?mode=` to their requests.

## Security

- **Tokens never reach page scripts.** The browser calls the portal's own `/api/...`. The proxy keeps the merchant's Riderr access and refresh tokens in `httpOnly`, `Secure`, `SameSite=Strict` cookies (`__Host-` prefixed in production), adds the token to each request, and refreshes it on the server. Logging in and verifying an email return no tokens, and the login answer is trimmed to a few user fields.
- **Only the portal's endpoints.** The proxy forwards an allowlist of methods and paths (`ALLOWED` in the route). Add a line there when the portal starts calling a new endpoint, or it gets a 404.
- **Cross-site requests are refused.** Writes must come from the portal's own origin (`Origin` / `Sec-Fetch-Site`), on top of `SameSite=Strict` cookies.
- **Content-Security-Policy** with a fresh nonce for every page: only Next's own scripts and the Google Maps loader run. Pages can't be framed. HSTS, `nosniff`, a referrer policy and a permissions policy are set on everything (`next.config.ts`).
- **Refresh tokens rotate**, so requests that need a refresh at the same time share one call. If the backend refuses the refresh, the browser retries once, then ends the session.
- **Rate limits:** the proxy passes the visitor's IP to the backend (`X-Forwarded-For`), whose sign-up limit is per IP. Behind a host that sets `X-Forwarded-For` (Vercel, most load balancers), this is the real visitor.
- **Not indexed:** `robots.txt`, `X-Robots-Tag` and a meta tag keep the portal out of search engines.

## Caching

- **API answers** (`/api/*`) are `private, no-store`: they hold secrets and per-merchant data, so no browser or shared cache keeps them. **Pages** are rendered per request (each needs its own nonce) and are `no-store` too. Next serves `/_next/static` files with long-lived immutable caching.
- **In the browser**, lists keep their last answer in memory: going back to a page shows it straight away while it refreshes. Identical requests in flight share one call, a change (e.g. adding a location) clears that area's cached lists, data refreshes when the tab comes back after 30 seconds, and everything is forgotten on logout.
