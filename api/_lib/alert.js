// Emails the owner of Review Gateway when someone books or cancels a visit. The address is a secret setting, never in the code.
import { SITE_URL, supabase } from "./server.js";
import { sayWhen } from "./slots.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");

export async function emailBooking(b, cancelled = false) {
  const { RESEND_API_KEY: key, ALERT_EMAIL: to } = process.env;
  if (!key || !to) {
    console.warn("Booking saved, but email alerts are not set up yet.");
    return false;
  }
  const when = sayWhen(b.slot_at);
  const start = Date.parse(b.slot_at);
  const where = `${b.address}, ${b.postcode}`;
  const calendar = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: `Trial visit: ${b.shop_name}`, dates: `${stamp(start)}/${stamp(start + 1800000)}`, location: where, details: `${b.contact_name}, ${b.contact}`,
  })}`;
  const rows = [["When", when], ["Shop", b.shop_name], ["Name", b.contact_name], ["Contact", b.contact], ["Address", where]];
  const title = cancelled ? "Trial visit cancelled" : "New trial booking";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `${b.id}-${cancelled ? "cancelled" : "booked"}` },
      body: JSON.stringify({
        from: process.env.ALERT_FROM || "Review Gateway <onboarding@resend.dev>",
        to: [to],
        subject: `${title}: ${b.shop_name}, ${when}`.replace(/[\r\n]+/g, " "),
        ...(b.contact.includes("@") ? { reply_to: b.contact } : {}),
        text: `${title}\n\n${rows.map((r) => r.join(": ")).join("\n")}\n\nAll bookings: ${SITE_URL}/admin`,
        html: `<h2>${title}</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>${cancelled ? "" : `<p><a href="${esc(calendar)}">Add to Google Calendar</a></p>`}<p><a href="${SITE_URL}/admin">See all bookings</a></p>`,
      }),
    });
    if (!res.ok) throw new Error(`email service said ${res.status}`);
    if (!cancelled) await supabase.from("trial_bookings").update({ emailed_at: new Date().toISOString() }).eq("id", b.id);
    return true;
  } catch (err) {
    console.error("Booking alert email failed:", err?.message);
    return false;
  }
}
