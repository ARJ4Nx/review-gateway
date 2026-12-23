// The live address that goes on the NFC cards. Keep it the same as SITE_URL in api/_lib/server.js.
export const SITE_URL = "https://reviewgateway.co.uk";

// The public contact address. Cloudflare forwards it to the owner.
export const SUPPORT_EMAIL = "hello@reviewgateway.co.uk";

// Live Stripe payment links. If you ever change a price in Stripe, make a new link and swap it in here.
export const TIERS = {
  free: { name: "Free", price: "£0", amount: 0, limit: 30, period: "lifetime", blurb: "30 reviews, no time limit" },
  starter: {
    name: "Starter",
    price: "£5/mo",
    amount: 5,
    limit: 100,
    period: "month",
    blurb: "100 reviews a month",
    link: "https://buy.stripe.com/4gM7sM8Y106Qb6uaJK87K00",
  },
  growth: {
    name: "Growth",
    price: "£10/mo",
    amount: 10,
    limit: 300,
    period: "month",
    blurb: "300 reviews a month",
    link: "https://buy.stripe.com/aFa00k1vz7zi0rQ3hi87K01",
  },
  pro: {
    name: "Pro",
    price: "£20/mo",
    amount: 20,
    limit: 1000,
    period: "month",
    blurb: "1,000 reviews a month",
    link: "https://buy.stripe.com/8x27sMgqt7zi0rQ8BC87K02",
  },
};

export const BILLING_PORTAL = "https://billing.stripe.com/p/login/4gM7sM8Y106Qb6uaJK87K00";

export const monthKey = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${m}`;
};

export function limitFor(biz) {
  const tier = TIERS[biz.tier] || TIERS.free;
  if (biz.tier === "free" || !biz.tier) return { count: biz.reviews_total || 0, limit: tier.limit, tier };
  const stale = biz.month_key !== monthKey();
  return { count: stale ? 0 : biz.reviews_this_month || 0, limit: tier.limit, tier };
}
