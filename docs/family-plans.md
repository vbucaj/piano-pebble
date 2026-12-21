# Family scan plans

## Decision and scope

Try monthly family plans for **server recognition**. A family that scans a whole book in a day can use only its remaining allowance. A family happy to download the on-device reader can do the same work free. The paid benefit is convenience on devices with limited memory or bandwidth. This is a hypothesis to test before setting prices. Track conversion, successful scans per paid family, reader cost, refunds and second-month retention in a consented pilot. If usage clusters around a single book purchase, compare one-time packs before expanding subscriptions.

| Plan  | Successful server scans per billing period | Local scanning, editing, practice and replay |
| ----- | -----------------------------------------: | -------------------------------------------- |
| Free  |                                          0 | Unlimited                                    |
| Basic |                                         10 | Unlimited                                    |
| Plus  |                                         50 | Unlimited                                    |

These are configurable test limits. Set monthly prices in a Stripe sandbox. No annual commitment, automatic top-ups, rollover, trials or per-learner fees. One successful recognition of one image or crop uses one scan, even if the page contains multiple exercises. A deliberate rescan counts again. Tutor and backups are separate. The existing unconfigured app retains its behavior, including free server scans where available.

## Architecture

1. The web server (`serve.js`) owns checkout and the resource being metered (`POST /api/scan`). Leave the standalone mobile tutor container, static export and bundled iOS UI out of web checkout. Require an isolated sandbox database and Stripe test key. Never expose a key, price override, customer ID or arbitrary return URL to the browser.
2. An adult connects inside **Scan a lesson** using a dedicated test invitation. The server resolves it to a stable opaque family ID. Codes stay in memory and never go to Stripe. Learner profiles are local nicknames, unsuitable for authorizing payments. No learner name, image, musical data or profile identifier enters Stripe. Stripe handles payment details and recurring terms on its hosted page.
3. PostgreSQL maps one family to one sandbox customer. Serialize checkout attempts per family. Reuse open sessions, reject conflicting plans and existing subscriptions. Use provider idempotency keys for creation retries. A parent can cancel or update payment details in Stripe's hosted portal. Configure it for cancellation at period end, without plan changes.
4. Read [current subscriptions](https://docs.stripe.com/api/subscriptions/list) from Stripe on status checks and before each paid scan. Grant only an active subscription with a paid invoice, one recognized price and a current billing window. A redirect grants nothing. Scheduled cancellations retain access until period end. Past due, missing, ambiguous and expired subscriptions grant no access. Provider failure blocks only paid operations. This small pilot deliberately trades a network request per scan for avoiding a stale subscription cache.
5. Serialize quota reservations in PostgreSQL across web replicas. Count completed scans and unexpired reservations within the provider billing window. Finalize only after the reader returns playable music. Release on failure. Expire abandoned reservations after the reader timeout. Persist no images or scores. A response lost after database commit can count as a scan. Provide a support adjustment process before charging real users.

## Requirements and implementation sequence

- [x] Test-only web configuration, separate adult authorization, database migration and plan lookup.
- [x] Stripe Checkout, billing portal, non-authoritative return flow and duplicate checkout protection.
- [x] Atomic usage cap, failed scan recovery, reset at the Stripe period boundary and a free local fallback.
- [x] Parent-facing price, allowance, remaining scans, renewal or end date, cancellation path and explicit test labels.
- [x] Exercise unauthorized requests, plan tampering, provider failure, retries, concurrent last-slot attempts and renewal. Verify that disabled billing preserves existing practice flows.

## Run the sandbox

Use a dedicated Stripe sandbox, two active fixed monthly per-unit Prices in the same currency and a test customer portal configuration. Allow payment method updates and cancellation at period end. Disable plan switching and trials. Use [Stripe test data](https://docs.stripe.com/testing) only.

1. Install dependencies with `npm ci` and `npm ci --prefix server`. Run `npm run build` and `npm run models` for the web scanner.
2. Configure the commented billing settings in [.env.example](../.env.example) in a private local `.env` file. Set `PIANO_BILLING=test`, a fresh PostgreSQL `DATABASE_URL`, the exact browser origin, both test Price IDs and a test secret key. Generate a separate random parent code per family with `openssl rand -hex 24`. Never reuse a family ID. Rotating the code with the same ID preserves the plan.
3. Run `npm start`. Open the configured origin and choose **Scan a lesson → Family plans → Check plan**. Choose Basic or Plus to open [Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create). Cancel or complete the sandbox flow, then enter the code again to refresh status. An open checkout can be resumed on its original tier until it expires.
4. For an active plan, select server scanning explicitly. Verify a successful page reduces the count and an unreadable one does not. Check cancellation using **Manage billing in Stripe** and the [customer portal](https://docs.stripe.com/api/customer_portal/sessions/create). At zero, local scans still work. The code is cleared when the picker closes, except for the in-progress photo and its retries.
5. Run `npm test` for simulated provider and scan tests, and `npm run e2e:billing` against the local web server with Playwright Chromium installed. The browser test intercepts checkout and uses illustrative prices. The Portable API workflow exercises database races with two pools. Before release, also test a real sandbox cycle, including decline, cancellation and renewal. Automated tests never contact Stripe.

The browser uses same-origin authenticated POST requests to `/api/v1/billing/status`, `/api/v1/billing/checkout/Basic`, `/api/v1/billing/checkout/Plus` and `/api/v1/billing/portal`. All accept only the parent bearer token as identity. The checkout path selects a server-defined price. The scanner returns 401 for invalid codes, 402 for exhausted or inactive plans, and 503 on provider failure. Do not log authorization headers or hosted checkout URLs.

## Before launch

- Replace manually issued codes with verified adult accounts, recovery, reauthentication and auditable family ownership. Review parental consent, tax, renewal disclosures, cancellation rights, privacy, retention and refund policies for each launch region. Decide whether a local-only family is a viable paying customer before changing the free tier.
- Use separate live credentials, database and deployment. Add request throttling, monitoring, incident procedures and a kill switch that preserves existing subscriber access. Do not enable live billing by editing just the key. Pilot only with synthetic families and Stripe test data.
- Before scaling, process [signed Stripe events](https://docs.stripe.com/webhooks) with raw-body verification, deduplication, replay-safe reconciliation and a periodic provider check. Cover renewals, payment recovery, immediate cancellation, refunds and disputes. Define an explicit mid-cycle tier-change policy before enabling switches.
- For iOS, plan two StoreKit auto-renewable products in one subscription group. Link verified adult identities via app account tokens. Verify signed transactions server-side, process App Store Server Notifications V2, support restoration and manage subscriptions in Apple’s UI. Map verified periods into the same family quota model and prevent double subscriptions across channels. Test purchases, renewal, refunds and revocation in Sandbox before submission. Recheck [Apple’s review guidelines](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase) for each storefront. This PR adds no iOS purchase link or StoreKit purchases.
