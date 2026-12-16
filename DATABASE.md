# Database and backend

Budget Tracker runs on **Supabase** (project `budget-tracker`, region eu-west-1).
The website (Next.js on Vercel) talks to it in three ways:

1. **Postgres** through Prisma, from the server only (tables below).
2. **Storage** buckets for pictures and videos.
3. An **Edge Function** that asks an AI model to pick a category.

## Tables (Postgres)

Defined in [`prisma/schema.prisma`](prisma/schema.prisma), created by the migrations in
[`prisma/migrations/`](prisma/migrations). Row Level Security is **on** for every table with no
policies, so the public Supabase API can't read or change them; only the website's server can.

| Table | What it holds | Notes |
|---|---|---|
| `Expense` | One spending entry: amount (cents), category, note, date | **`receiptUrl`** (new, optional): public link to a receipt photo. Empty when there's no photo. |
| `BudgetTarget` | Ideal monthly budget per category | |
| `Offer` | Deals for the discount finder | Sample data from made-up shops (`isSample = true`) |
| `Ad` | Sponsored slideshow items: headline, image/video link, hidden click-through link, order, active | |
| `Product` | Left over from the starter setup | Not used by the pages |

Categories (shared by the form, the database and the AI):
`Food, Transport, Bills, Entertainment, Health, Shopping, Other`.

## Storage buckets

| Bucket | Public to view | Accepts | Max size | Who can add | Who can delete |
|---|---|---|---|---|---|
| `receipts` | Yes | Images only (JPG, PNG, WebP, GIF, AVIF, HEIC) | 5 MB | **Anyone**, from the expense form | Nobody from the website |
| `ads` | Yes | Images and videos (MP4, WebM, MOV) | 50 MB | Only the owner, from the local `/budget/ads` page (secret key) | Only the owner, same page |

- Receipt flow: pick a photo in **Add an expense**, it uploads straight to `receipts`, and its
  public link is saved in `Expense.receiptUrl`. The list shows a thumbnail that opens the photo.
- The form refuses anything that isn't an image under 5 MB with a friendly message, and the bucket
  enforces the same limits, so a direct upload is refused too.
- Storage policy: one INSERT policy, "Anyone can upload receipt images" (`bucket_id = 'receipts'`).
  No UPDATE or DELETE policy, so nobody can change or remove files through the public key.

## Edge Function: `categorize`

Source: [`supabase/functions/categorize/index.ts`](supabase/functions/categorize/index.ts).
Address: `https://<project-ref>.supabase.co/functions/v1/categorize`

- **Receives:** `POST { "description": "Uber to the airport" }` with the project's publishable
  key in the `apikey` header.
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

- **Anyone can add receipt photos** to the `receipts` bucket (there's no sign-in yet).
- **Anyone can use the site**: add or delete expenses and edit the ideal budget (no sign-in yet).
- **Anyone with the publishable key can call `categorize`**. The key is public by design, so this
  could use up the free OpenRouter quota; the function only accepts short descriptions.
- Ads can only be managed from the owner's computer; the live site only shows them.

## Keys and where they live

| Name | Where | Public? |
|---|---|---|
| `DATABASE_URL`, `DATABASE_PASSWORD` | `.env` (local), Vercel env vars | Secret |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env`, Vercel env vars | Public (sent to the browser) |
| `SUPABASE_SECRET_KEY` | `.env` on the owner's computer only | Secret, never in Vercel |
| `OPENROUTER_API_KEY` | Supabase → Edge Functions → Secrets only | Secret, never in code, `.env` or Vercel |
