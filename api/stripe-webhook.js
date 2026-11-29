import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

// Vercel: we need the raw body to check Stripe's signature
export const config = { api: { bodyParser: false } };

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// Price in pence -> plan name
const AMOUNT_TO_TIER = { 500: "starter", 1000: "growth", 2000: "pro" };

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function monthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).send("Method not allowed");

  let event;
  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers["stripe-signature"];
    event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Bad signature:", err.message);
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const businessId = session.client_reference_id;
    const tier = AMOUNT_TO_TIER[session.amount_total];

    // Only upgrade if the money has actually been taken
    if (session.payment_status !== "paid") {
      console.log("Session not paid, ignoring:", session.id);
      return res.status(200).json({ received: true, ignored: "not paid" });
    }

    if (!businessId || !tier) {
      console.error("Missing business id or unknown amount:", businessId, session.amount_total);
      return res.status(200).json({ received: true, ignored: "no match" });
    }

    const { error } = await supabase
      .from("businesses")
      .update({ tier, month_key: monthKey(), reviews_this_month: 0 })
      .eq("id", businessId);

    if (error) {
      console.error("Supabase update failed:", error.message);
      return res.status(500).send("Database update failed");
    }
  }

  return res.status(200).json({ received: true });
}
