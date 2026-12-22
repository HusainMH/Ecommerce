# Database and backend

Budget Tracker runs on **Supabase** (project `budget-tracker`, region eu-west-1).
The website (Next.js on Vercel) talks to it in four ways:

1. **Auth**: email and password accounts (sign-in section below).
2. **Postgres** through Prisma, from the server only (tables below).
3. **Storage** buckets for pictures and videos.
4. An **Edge Function** that asks an AI model to pick a category.

## Sign-in (Supabase Auth)

Every budget is private to one account. Pages:

| Page | What it does |
|---|---|
| `/login` | Sign in, create an account, or ask for a password-reset email |
| `/auth/callback` | Where email links land (confirm sign-up, reset password); then sends you on |
| `/account/password` | Choose a new password after a reset link |
| `/budget` | Your budget; signed-out visitors are sent to `/login` |

- **Session:** kept in cookies by `@supabase/ssr`. [`src/proxy.ts`](src/proxy.ts) refreshes it on
  every request and redirects signed-out visitors away from `/budget`.
- **Every server action checks the user itself** (`requireUser()` in
  [`src/lib/auth.ts`](src/lib/auth.ts)) and only reads or changes rows with that user's id, so a
  page redirect is never the only protection.
- **Supabase settings:** Site URL is the live site; redirect URLs allow the live site and
  `http://localhost:3000`. "Confirm email" is **off**, because Supabase's built-in email sender
  only delivers to the project team's addresses (a few per hour). Password-reset emails have the
  same limit until a real email service (for example Resend) is connected under Auth → SMTP.

## Tables (Postgres)

Defined in [`prisma/schema.prisma`](prisma/schema.prisma), created by the migrations in
[`prisma/migrations/`](prisma/migrations). Row Level Security is **on** for every table. The
website's server connects as the database owner through Prisma and filters by the signed-in user.

| Table | What it holds | Notes |
|---|---|---|
| `Expense` | One spending entry: amount (cents), category, note, date | **`userId`**: the owner's account id (`auth.users.id`). **`receiptPath`** (optional): where its receipt photo is in the private `receipts` bucket, `<userId>/<uuid>.jpg`. |
| `BudgetTarget` | Ideal monthly budget per category, per user | Key is (`userId`, `category`), so each user has their own targets. |
| `Offer` | Deals for the discount finder | Sample data from made-up shops (`isSample = true`) |
| `Ad` | Sponsored slideshow items: headline, image/video link, hidden click-through link, order, active | |
| `Product` | Left over from the starter setup | Not used by the pages |

Categories (shared by the form, the database and the AI):
`Food, Transport, Bills, Entertainment, Health, Shopping, Other`.

**Row Level Security policies** (migration `3_user_ownership`), for the public Supabase API:

- `Expense`: "Users manage their own expenses", for signed-in users, only rows where
  `userId = auth.uid()`.
- `BudgetTarget`: "Users manage their own budget targets", same rule.
- `Offer`, `Ad`, `Product`: no policies, so the public API can't read or change them.

Checked with two accounts: each saw only their own expenses, and a visitor who isn't signed in
got 0 rows from both tables.

## Storage buckets

| Bucket | Public to view | Accepts | Max size | Who can add | Who can delete |
|---|---|---|---|---|---|
| `receipts` | **No** (private) | Images only (JPG, PNG, WebP, GIF, AVIF, HEIC) | 5 MB | Signed-in users, only into their own folder | The owner, by deleting the expense |
| `ads` | Yes | Images and videos (MP4, WebM, MOV) | 50 MB | Only the owner, from the local `/budget/ads` page (secret key) | Only the owner, same page |

- Receipt flow: pick a photo in **Add an expense**. It uploads with your sign-in to
  `receipts/<your user id>/<random id>.jpg`, and that path is saved in `Expense.receiptPath`
  (the server checks the path is in your own folder).
- Showing photos: the budget page asks Supabase for **signed links that work for 1 hour**, only
  for your own photos. Thumbnails load straight from Supabase, not through Vercel's image cache.
- Deleting an expense also deletes its photo.
- The form refuses anything that isn't an image under 5 MB with a friendly message, and the bucket
  enforces the same limits, so a direct upload is refused too.
- Storage policies (migration `4_private_receipts`), all for signed-in users and only where the
  first folder of the file's path is their own user id: "Users upload receipts to their own
  folder" (INSERT), "Users view their own receipts" (SELECT), "Users delete their own receipts"
  (DELETE). No UPDATE policy. Visitors who aren't signed in can't upload, list or open anything.

## Edge Function: `categorize`

Source: [`supabase/functions/categorize/index.ts`](supabase/functions/categorize/index.ts).
Address: `https://<project-ref>.supabase.co/functions/v1/categorize`

- **Receives:** `POST { "description": "Uber to the airport" }` with the project's publishable
  key in the `apikey` header **and the signed-in user's token** in `Authorization: Bearer ...`.
  The function asks Supabase Auth whether that token belongs to a signed-in user; if not, it
  answers 401 "Please sign in" without calling the AI.
- **Returns:** `{ "category": "Transport" }`, one of the seven categories above.
- **Model:** free OpenRouter models, tried in order until one answers with a real category:
  `nvidia/nemotron-3.5-lightning:free`, then `z-ai/glm-5.3:free`, `google/gemma-4-31b-it:free`,
  `google/gemma-4-26b-a4b-it:free` (free models are often busy). Temperature 0, 16 s total.
- **Instruction to the model:** sort the spending into exactly one of the seven categories and
  reply with that word only (with a short description of what belongs in each).
- **Key:** read from the Supabase secret **`OPENROUTER_API_KEY`** (Edge Functions → Secrets).
  The key is never in this repository, never in Vercel, and never sent to the browser.
- **In the website:** leave Category on **"✨ Let AI choose"** and press **Add expense**. A
  thinking face shows while waiting, the category is filled in, and the expense is saved. If the
  AI fails or there's no description, the form says so and you pick the category yourself.
- `verify_jwt` is off (the new `sb_publishable_` keys aren't JWTs); the function checks the
  `apikey` header against the project's publishable keys itself and only allows the live site
  and `localhost` as browser origins.

## What's open for now

- **Anyone can create an account** (no email confirmation for now, see Sign-in above).
- **Any signed-in user can call `categorize`** as often as they like (no per-user limit yet), so
  one account could use up the free OpenRouter quota. Descriptions are cut to 200 characters.
- Ads can only be managed from the owner's computer; the live site only shows them.

## Keys and where they live

| Name | Where | Public? |
|---|---|---|
| `DATABASE_URL`, `DATABASE_PASSWORD` | `.env` (local), Vercel env vars | Secret |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env`, Vercel env vars | Public (sent to the browser) |
| `SUPABASE_SECRET_KEY` | `.env` on the owner's computer only | Secret, never in Vercel |
| `OPENROUTER_API_KEY` | Supabase → Edge Functions → Secrets only | Secret, never in code, `.env` or Vercel |

## Payments (Tap)

Advertisers pay for ad slots through Tap Payments. Everything about it, including the flow, the state machine, the failure handling and the test results, is in [PAYMENTS.md](PAYMENTS.md). In short:

- `AdPlan`: the price list (fils, 1 KWD = 1000 fils). Anyone can read it.
- `Ad.paymentStatus`: `pending -> awaiting_payment -> paid | failed | expired`. Only the payment edge functions (`service_role`) can change it; a trigger refuses everyone else.
- `Payment`: one row per checkout attempt, with Tap's charge id.
- `PaymentStatusLog`: the audit log of every status change.
- Edge functions: `initiate-payment`, `payment-webhook`, `expire-payments` (run hourly by `pg_cron`).
- Secret: `TAP_SECRET_KEY` in Supabase Edge Function Secrets only.