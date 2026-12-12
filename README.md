# ReviewGateway

**More Google reviews for local businesses, with bad experiences handled privately.**

Live: **[review-gateway.vercel.app](https://review-gateway.vercel.app)**

![ReviewGateway owner dashboard](docs/dashboard.png)

## How it works

1. **Tap.** The business puts an NFC review card on the counter. A customer taps it with their phone.
2. **Rate.** A simple page asks them to rate their visit from 1 to 5 stars.
3. **Route.**
   - **4 or 5 stars:** they're sent straight to the business's Google review page.
   - **1 to 3 stars:** they leave private feedback for the owner instead, so problems can be fixed before they turn into public reviews.
4. **Track.** The owner logs in to a dashboard with total reviews, average rating and the latest feedback.

## Features

- Business sign-up and login
- Personal customer link for each business, plus a place to save their Google review link
- Owner dashboard: total reviews, average rating, positive vs needs-attention counts and a feed of recent feedback
- Plans (Free, Starter, Growth and Pro) with review limits
- Paid plans through **Stripe Checkout**, with a webhook that upgrades the account after payment and moves it back to Free if the subscription is cancelled
- Terms and Privacy pages, and a "manage subscription" link

## Built with

| Part | Tool |
|---|---|
| Front end | React 18 + Vite |
| Accounts and database | Supabase (auth + Postgres) |
| Payments | Stripe Checkout + webhooks (`api/stripe-webhook.js`, a Vercel serverless function) |
| Hosting | Vercel |
| Development | Built with AI tools including Claude Code |

## Run it locally

```
npm install
cp .env.example .env
# add your own Supabase URL and anon key to .env
npm run dev
```

The Stripe webhook also needs `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, set as environment variables in Vercel. Keys are never stored in the code.

---

Made by [Arjan Phagura](https://arjan-phagura.vercel.app).
