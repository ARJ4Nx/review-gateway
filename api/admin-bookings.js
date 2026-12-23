import { HttpError, handle, readBody, requireAdmin, supabase } from "./_lib/server.js";

const get = handle("GET", async (req) => {
  await requireAdmin(req);
  const { data, error } = await supabase
    .from("trial_bookings").select("*")
    .gte("slot_at", new Date(Date.now() - 14 * 86400000).toISOString())
    .order("slot_at");
  if (error) throw error;
  return {
    emailReady: Boolean(process.env.RESEND_API_KEY && process.env.ALERT_EMAIL),
    bookings: data.map((b) => ({
      id: b.id, at: b.slot_at, shop: b.shop_name, name: b.contact_name, contact: b.contact, address: b.address, postcode: b.postcode, status: b.status,
    })),
  };
});

const post = handle("POST", async (req) => {
  await requireAdmin(req);
  const { id } = readBody(req);
  const { data, error } = await supabase.from("trial_bookings").update({ status: "cancelled" }).eq("id", String(id)).select("id");
  if (error || !data.length) throw new HttpError(404, "Couldn't find that booking.");
  return { ok: true };
});

export default (req, res) => (req.method === "POST" ? post : get)(req, res);
