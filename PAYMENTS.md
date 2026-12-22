# Payments (Tap Payments, test mode)

Advertisers pay to put an ad in the "Offers for you" slideshow. In the assignment's words:

| Assignment | This app |
|---|---|
| booking | an advertiser's ad (`Ad` table) |
| services table (the price list) | `AdPlan` table (`week` 5.000 KWD, `month` 15.000 KWD) |
| `payment_status` | `Ad.paymentStatus` |

## 1. Five facts from Tap's docs

1. **Create a charge:** `POST https://api.tap.company/v2/charges` with `Authorization: Bearer sk_test_...`. It needs `amount`, `currency`, `customer` (first name and email), `source.id = "src_all"` (Tap's hosted page) and `redirect.url`. The reply has an `id` starting `chg_` and `transaction.url`, the page to send the customer to. A new charge starts as `INITIATED`.
2. **Webhook:** set per charge with `post.url`. There's no dashboard setting for it. Tap posts the whole charge as JSON. Tap can't reach `localhost`, so the webhook must be on a public URL, which is why it's a Supabase Edge Function.
3. **Signature:** the `hashstring` header is an HMAC-SHA256 (hex) made with our secret key over `x_id{id}x_amount{amount}x_currency{currency}x_gateway_reference{reference.gateway}x_payment_reference{reference.payment}x_status{status}x_created{transaction.created}`. The amount uses the currency's decimals (KWD has 3, so `5.000`). Confirmed in testing: real Tap webhooks pass our check, and forged ones get 401.
4. **Statuses:** `INITIATED`, `CAPTURED` (paid), and failures: `DECLINED`, `FAILED`, `CANCELLED`, `ABANDONED`, `RESTRICTED`, `VOID`, `TIMEDOUT`, `UNKNOWN`. Read a charge again with `GET /v2/charges/{id}`.
5. **Return trip:** after paying, Tap sends the browser to `redirect.url` with `?tap_id=chg_...`. That address can be typed by anyone, so it's never trusted. KWD minimum is 0.100. Test card: MasterCard `5123450000000008`, expiry 01/39, CVV 100. In testing, failing the 3D Secure step gives `DECLINED (516)`. Tap's page now rejects the old "decline" expiry 05/22 as a past date.

Not documented by Tap: how often it retries a webhook, and which response code it expects. We return 200 once handled, and 500 only when we want a retry (for example, Tap's API was unreachable).

## 2. Brainstorm answers

- **Mental model:** our server asks Tap for a payment page for a fixed amount. The customer pays on Tap's page, never ours, so we never see card numbers. Tap then tells our server the result through the webhook. The browser's return trip is only for showing a page.
- **The async problem:** the customer can close the tab, lose signal, or come back before Tap has decided. So "returned to our site" doesn't mean "paid". The page shows the status from the database and updates live (Supabase Realtime) when the webhook arrives, which can be seconds later.
- **State machine:** `pending → awaiting_payment → paid | failed | expired`. `failed` and `expired` can go back to `awaiting_payment` (try again). `paid` is final: the database refuses nothing after it, and the webhook ignores later events.
- **Failure modes:** declined card, abandoned checkout, double tap, duplicate or late webhooks, Tap down while starting, Tap down while the webhook checks back, a wrong amount captured. Each one has a row in the table in section 4.
- **Trust boundary:** the browser is untrusted. It sends only the ad id. Price, currency and the paid status are decided on the server: price from `AdPlan`, paid from the signed webhook, which is re-checked with Tap and compared with the amount we charged.

## 3. The flow

1. **Save the ad.** The form saves the ad with `status = unpaid` and `paymentStatus = pending` (gray badge). No money is involved yet.
2. **Pay now.** The button calls the `initiate-payment` edge function with **only** `{ "adId": "..." }`, plus the signed-in user's token. The button is disabled from the first click.
3. **`initiate-payment`:**
   - checks the user owns the ad and it isn't paid;
   - reads the price from `AdPlan`;
   - claims the ad atomically (`awaiting_payment`, blue badge);
   - records a `Payment` row;
   - creates the Tap charge, with `post.url` pointing at the webhook;
   - returns Tap's page URL, and the browser goes there.
4. **The customer pays on Tap's page** (3D Secure included).
5. **Tap calls `payment-webhook`** at `https://eyuswmohvunxwznfrttv.supabase.co/functions/v1/payment-webhook`. The webhook:
   - verifies `hashstring`;
   - fetches the charge again from Tap;
   - checks the amount and currency;
   - sets `paid` (green badge, and the ad goes to the admin for approval) or `failed` (red badge).
6. **Tap sends the browser to `/advertise/return?ad=...`.** That page only reads the status, and updates live.
7. **Every hour,** `pg_cron` calls `expire-payments`. Checkouts still `awaiting_payment` after more than 1 hour become `expired` (orange badge).
8. **The admin approves the paid ad.** It goes live for the days paid for.

## 4. Failure handling

| What goes wrong | What happens |
|---|---|
| Card declined / 3D Secure failed / cancelled | Webhook gets `DECLINED`/`CANCELLED` and sets `failed`. The customer sees "Try again". |
| Customer abandons the checkout | `expire-payments` (hourly, `pg_cron` job `expire-abandoned-payments`) sets `expired` after more than 1 hour. |
| Double tap on Pay | The button disables on the first click. The function claims the ad with one conditional `UPDATE`: only one request wins, and the others get the same open checkout (`reused: true`) or a 409. Tap's `reference.idempotent` is also set. |
| Duplicate or late webhook | The ad is already `paid`, so it's logged as `duplicate webhook ignored` and returns 200. A repeated failure status is ignored the same way. |
| Forged webhook | `hashstring` doesn't match, so it gets 401 and nothing changes. |
| Tampered amount (`amount: 0.001` sent from DevTools) | Ignored: the function reads only `adId`. Tap's page and Tap's record both show 5.000 KWD. |
| Fake success URL (`?status=success`) | Ignored: the return page only reads the database. |
| Captured amount differs from what we charged | The Payment is marked `MISMATCH` and the ad is **not** marked paid. |
| Tap unreachable when the webhook checks back | Returns 500 so Tap retries. |
| Tap unreachable when starting | The Payment is marked `ERROR` and the ad `failed`. The customer can try again. |

## 5. Who can change `paymentStatus`

- `anon` and `authenticated` have no `INSERT`/`UPDATE`/`DELETE` on `Ad` at all.
- The trigger `Ad_guard_payment_status` refuses changes to `paymentStatus` or `paymentStartedAt` by anyone except `service_role`, even the database owner. A new ad is always forced to start at `pending`.
- Only the three edge functions use `service_role`.
- Every change is written to `PaymentStatusLog` (from, to, who, when): this is the audit log.
- RLS lets advertisers see their own ads and lets the admin see all of them. Realtime respects RLS, so the live badges show only what each user may see.

## 6. Checks run (22 Dec 2026, Tap test mode)

| Check | Result |
|---|---|
| Tampering: `{adId, amount: 0.001, currency: "USD"}` | Tap charge is **5 KWD** (Tap page and `GET /v2/charges`) |
| Successful payment (test card, 3D Secure) | `CAPTURED`; the webhook returned 200 in the Supabase logs and the badge turned green live |
| Truth test: `/advertise/return?...&status=success&paid=true` on an unpaid ad | Still "Not paid yet · Pending" |
| `anon` / `authenticated` `UPDATE paymentStatus` | `permission denied for table Ad` |
| Database owner `UPDATE paymentStatus` | Blocked by the trigger |
| `service_role` update | Allowed, and logged in `PaymentStatusLog` |
| Declined (3D Secure failed) | `DECLINED (516)` turned the ad `failed` |
| Cancelled checkout | `CANCELLED (302)` turned the ad `failed` |
| Abandoned (started 2 hours ago, then the job ran) | `{"expired":1}`, and the ad turned `expired` |
| Double tap (3 requests at once) | One Tap charge; the other two were reused or refused |
| Duplicate webhook (the same signed body sent twice) | Both got 200 `{"duplicate":true}` and the log says "duplicate webhook ignored" |
| Forged webhook (bad `hashstring`) | 401 |

## 7. Setup

- **Supabase Edge Function secret:** `TAP_SECRET_KEY`. The test key goes here; the live key replaces it later. It isn't an app env var and is never committed.
  - Type the key or copy it from a plain-text file. Copying it from a masked field pastes dots, which the functions report in the logs.
- **Edge functions** (all with `verify_jwt` off; they check the key or user themselves):
  - `initiate-payment` (needs the publishable key and a signed-in user);
  - `payment-webhook` (needs a valid `hashstring`);
  - `expire-payments`.
- **Database migrations:** `5_ad_payments`, `6_payment_state_machine` and `7_expire_payments_cron`.
- **Going live:** put your own `sk_live_...` key in the secret. The webhook and redirect URLs are set per charge, so nothing else changes.
