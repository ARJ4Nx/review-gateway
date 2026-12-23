import { createHash, timingSafeEqual } from "node:crypto";
import { HttpError, bearerToken, handle, supabase } from "./_lib/server.js";
import { emailBooking } from "./_lib/alert.js";
import { sendShopNotices } from "./_lib/notices.js";

const sha = (s) => createHash("sha256").update(s).digest();

// Runs once a day from vercel.json. Vercel sends the CRON_SECRET by itself.
// Sends any booking or shop email that was missed the first time, and deletes old bookings and password requests so we don't keep people's details for ever.
// It never deletes shop accounts. Only the admin page does that.
export default handle("GET", async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(sha(bearerToken(req)), sha(secret))) {
    throw new HttpError(401, "Not allowed.");
  }

  const { data, error } = await supabase
    .from("trial_bookings").select("*")
    .in("status", ["booked", "requested"]).is("emailed_at", null).gte("slot_at", new Date().toISOString());
  if (error) throw error;
  for (const b of data) await emailBooking(b);

  const { error: oldError } = await supabase.from("trial_bookings").delete().lt("slot_at", new Date(Date.now() - 90 * 86400000).toISOString());
  if (oldError) throw oldError;

  const { error: resetError } = await supabase.from("password_resets").delete().lt("sent_at", new Date(Date.now() - 30 * 86400000).toISOString());
  if (resetError) throw resetError;

  await sendShopNotices();
  return { ok: true };
});
