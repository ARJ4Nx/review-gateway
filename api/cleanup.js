import { createHash, timingSafeEqual } from "node:crypto";
import {
  HttpError,
  UNCLAIMED_HOURS,
  bearerToken,
  deleteUserAndData,
  handle,
  listAllUsers,
  supabase,
} from "./_lib/server.js";
import { emailBooking } from "./_lib/alert.js";

const sha = (s) => createHash("sha256").update(s).digest();

function isExpired(user) {
  const meta = user.app_metadata || {};
  if (meta.must_change_password !== true || meta.is_admin === true) return false;
  const created = Date.parse(meta.temp_created_at || user.created_at);
  return Number.isFinite(created) && Date.now() - created > UNCLAIMED_HOURS * 60 * 60 * 1000;
}

// Sends any booking alert that failed the first time, and deletes old bookings so we don't keep people's details for ever
async function tidyBookings() {
  const { data, error } = await supabase
    .from("trial_bookings").select("*")
    .in("status", ["booked", "requested"]).is("emailed_at", null).gte("slot_at", new Date().toISOString());
  if (error) throw error;
  for (const b of data) await emailBooking(b);
  const { error: oldError } = await supabase.from("trial_bookings").delete().lt("slot_at", new Date(Date.now() - 90 * 86400000).toISOString());
  if (oldError) throw oldError;
}

// Runs once a day from vercel.json. Vercel sends the CRON_SECRET by itself.
export default handle("GET", async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(sha(bearerToken(req)), sha(secret))) {
    throw new HttpError(401, "Not allowed.");
  }

  let deleted = 0;
  let failed = 0;
  for (const listed of (await listAllUsers()).filter(isExpired)) {
    try {
      // Look again right before deleting, in case the owner claimed it a moment ago
      const { data, error } = await supabase.auth.admin.getUserById(listed.id);
      if (error) throw error;
      if (!isExpired(data.user)) continue;
      await deleteUserAndData(data.user);
      deleted += 1;
    } catch (err) {
      failed += 1;
      console.error("Could not delete unclaimed account:", listed.id, err?.message);
    }
  }

  try {
    await tidyBookings();
  } catch (err) {
    console.error("Could not tidy the bookings:", err?.message);
  }

  console.log(`Cleanup finished. Deleted ${deleted}, failed ${failed}.`);
  if (failed) throw new HttpError(500, `Deleted ${deleted}, failed ${failed}.`);
  return { deleted };
});
