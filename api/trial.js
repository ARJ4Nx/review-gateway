// The public "Book a free trial" page: shows free times, takes bookings, and lets a shop see or cancel its own.
import { HttpError, SITE_URL, handle, readBody, supabase } from "./_lib/server.js";
import { emailBooking } from "./_lib/alert.js";
import { readOffer } from "../src/lib/offer.js";
import { allSlots, readPostcode, sayWhen } from "./_lib/slots.js";

const HOUR = 3600000;
const PER_HOUR = 8; // stops someone filling up the diary with junk
const PER_DAY = 25;
const PER_CONTACT = 2;
const OPEN = ["booked", "requested"];
const isId = (id) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id || "");

async function freeDays() {
  const slots = allSlots();
  if (!slots.length) return [];
  const { data, error } = await supabase.from("trial_bookings").select("slot_at").eq("status", "booked").gte("slot_at", slots[0].at);
  if (error) throw error;
  const taken = new Set(data.map((b) => Date.parse(b.slot_at)));
  const days = new Map();
  for (const s of slots) {
    if (taken.has(Date.parse(s.at))) continue;
    if (!days.has(s.date)) days.set(s.date, []);
    days.get(s.date).push(s.at);
  }
  return [...days].map(([date, times]) => ({ date, times }));
}

// How many shops are on a paid plan, for the "first 100 shops" offer
async function offer() {
  const { count, error } = await supabase.from("businesses").select("id", { count: "exact", head: true }).in("tier", ["starter", "growth", "pro"]);
  if (error) throw error;
  return readOffer(count);
}

// The booking's random id works like a key: only the person who booked has it
async function findBooking(id) {
  if (!isId(id)) throw new HttpError(404, "We couldn't find that booking.");
  const { data, error } = await supabase.from("trial_bookings").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "We couldn't find that booking.");
  return data;
}
const shown = (b) => ({ id: b.id, shop: b.shop_name, at: b.slot_at, where: `${b.address}, ${b.postcode}`, status: b.status, past: Date.parse(b.slot_at) < Date.now() });

function text(value, max, message) {
  const s = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!s || s.length > max) throw new HttpError(400, message);
  return s;
}

function readContact(value) {
  const s = text(value, 254, "Add a phone number or email.");
  if (s.includes("@")) {
    if (!/^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&.]{2,}$/.test(s)) throw new HttpError(400, "That email doesn't look right.");
    return s.toLowerCase();
  }
  const digits = s.replace(/[\s().-]/g, "").replace(/^(\+44|0044)0?/, "0");
  if (!/^0\d{9,10}$/.test(digits)) throw new HttpError(400, "That phone number doesn't look right.");
  return digits;
}

const get = handle("GET", async (req) => {
  const params = new URL(req.url, SITE_URL).searchParams;
  if (params.has("offer")) return { offer: await offer() };
  const id = params.get("id");
  return id ? { booking: shown(await findBooking(id)) } : { days: await freeDays() };
});

const post = handle("POST", async (req) => {
  const body = readBody(req);

  if (body.action === "cancel") {
    const b = await findBooking(body.id);
    if (Date.parse(b.slot_at) < Date.now()) throw new HttpError(400, "That visit has already passed.");
    if (OPEN.includes(b.status)) {
      const { data, error } = await supabase.from("trial_bookings").update({ status: "cancelled" }).eq("id", b.id).in("status", OPEN).select();
      if (error) throw error;
      if (data.length) await emailBooking(b, "cancelled");
    }
    return { booking: shown({ ...b, status: OPEN.includes(b.status) ? "cancelled" : b.status }) };
  }

  if (body.website) throw new HttpError(400, "Something went wrong. Please try again."); // a hidden box only junk robots fill in
  const row = {
    shop_name: text(body.shop, 80, "Add your shop's name."),
    address: text(body.address, 200, "Add your shop's address."),
    contact_name: text(body.name, 80, "Add your name."),
    contact: readContact(body.contact),
  };
  if (body.agree !== true) throw new HttpError(400, "Tick the box about the stand first.");
  row.agreed_at = new Date().toISOString();
  const area = readPostcode(body.postcode);
  if (!area) throw new HttpError(400, "That postcode doesn't look right.");
  row.status = area.covered ? "booked" : "requested"; // a request does not hold the time until it is accepted
  row.postcode = area.postcode;

  const slot = allSlots().find((s) => s.at === body.at);
  if (!slot) throw new HttpError(409, "That time has gone. Please pick another.");
  row.slot_at = slot.at;

  const count = (q) => q.then(({ count: n, error }) => { if (error) throw error; return n; });
  const table = () => supabase.from("trial_bookings").select("id", { count: "exact", head: true });
  if (await count(table().gte("created_at", new Date(Date.now() - HOUR).toISOString())) >= PER_HOUR
    || await count(table().gte("created_at", new Date(Date.now() - 24 * HOUR).toISOString())) >= PER_DAY) {
    throw new HttpError(429, "We're getting a lot of bookings right now. Please try again later.");
  }
  if (await count(table().eq("contact", row.contact).in("status", OPEN).gte("slot_at", new Date().toISOString())) >= PER_CONTACT) {
    throw new HttpError(409, "You already have a visit booked.");
  }

  const { data, error } = await supabase.from("trial_bookings").insert(row).select().single();
  if (error?.code === "23505") throw new HttpError(409, "That time has gone. Please pick another."); // someone took it a moment ago
  if (error) throw error;
  await emailBooking(data);
  return { booking: shown(data) };
});

// A calendar file, which phones open straight in their own calendar app
async function calendar(req, res, id) {
  try {
    const b = await findBooking(id);
    const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
    const esc = (s) => s.replace(/[\\;,]/g, "\\$&");
    const start = Date.parse(b.slot_at);
    const fold = (l) => l.match(/.{1,60}/gu).join("\r\n ");
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Review Gateway//Trial//EN", "BEGIN:VEVENT",
      `UID:${b.id}@reviewgateway.co.uk`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + 1800000)}`,
      "SUMMARY:Review Gateway free trial visit", `LOCATION:${esc(`${b.address}, ${b.postcode}`)}`,
      `DESCRIPTION:${esc(`See or cancel your booking: ${SITE_URL}/trial?b=${b.id}`)}`, "END:VEVENT", "END:VCALENDAR",
    ];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="review-gateway-visit.ics"');
    return res.status(200).send(`${lines.map(fold).join("\r\n")}\r\n`);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err instanceof HttpError ? err.message : "Something went wrong. Please try again." });
  }
}

export default function trial(req, res) {
  const params = new URL(req.url, SITE_URL).searchParams;
  if (req.method === "GET" && params.has("calendar")) return calendar(req, res, params.get("calendar"));
  return (req.method === "POST" ? post : get)(req, res);
}
