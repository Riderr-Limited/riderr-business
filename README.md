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
| `NEXT_PUBLIC_API_URL` | The Riderr API, including `/api`. Defaults to `https://riderr-backend.onrender.com/api` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Maps JavaScript and Places APIs, for the map pickers. Without it, merchants type coordinates instead |
| `NEXT_PUBLIC_MERCHANT_DOCS_URL` | Where merchants read MERCHANT_API.md. The sidebar "Docs" link is hidden when it's empty |

The backend must list the portal's address in `DEVELOPER_PORTAL_URL` (e.g. `https://developers.riderr.ng`, or `http://localhost:3001` locally), or the browser blocks its requests (CORS).

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

## How it's built

Next.js 16 (App Router), React 19 and Tailwind 4, with the same brand colours as the Riderr website. All pages render in the browser and call the API directly with the merchant's access token.

| Path | What's there |
|---|---|
| `lib/api.ts` | API client: `{ success, data }` envelopes, `ApiError` with `code`, refreshes the access token once on a 401 |
| `lib/auth.tsx` | Log in and out. Refuses non-merchant accounts |
| `lib/portal.tsx` | The merchant account (`GET /merchant/account`) and the test/live switch, shared by every screen |
| `lib/useApi.ts` | Loads lists and pages, with page numbers that reset when filters change |
| `components/ui.tsx` | Buttons, fields, dialogs, and the show-once secret dialog for keys and webhook secrets |
| `components/LocationPicker.tsx` | Address search and a draggable pin (Google Maps) |
| `app/(auth)/` | Sign up, verify email, log in, forgot and reset password |
| `app/(portal)/` | Home checklist, API keys, pickup locations, webhooks and event log, deliveries, fee calculator, billing, business details |

The test/live switch is in the header and saved in the browser. Screens that show data add `?mode=` to their requests.
