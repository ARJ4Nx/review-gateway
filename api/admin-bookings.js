import { HttpError, handle, readBody, requireAdmin, supabase } from "./_lib/server.js";

const STEPS = {
  accept: { from: "requested", to: "booked" },
  decline: { from: "requested", to: "declined" },
  cancel: { from: "booked", to: "cancelled" },
};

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
  const { id, action } = readBody(req);
  const step = Object.hasOwn(STEPS, action) ? STEPS[action] : null;
  if (!step) throw new HttpError(400, "Bad request.");
  const { data, error } = await supabase
    .from("trial_bookings").update({ status: step.to })
    .eq("id", String(id)).eq("status", step.from)
    .select("status");
  if (error?.code === "23505") throw new HttpError(409, "You already have a visit at that time. Call them to agree another.");
  if (error || !data.length) throw new HttpError(404, "That booking has changed. Refresh the page.");
  return { status: data[0].status };
});

export default (req, res) => (req.method === "POST" ? post : get)(req, res);
