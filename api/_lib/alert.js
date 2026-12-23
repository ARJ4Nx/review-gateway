// Sends emails. Alerts go to the owner of Review Gateway, whose address is a secret setting, never in the code.
import { SITE_URL, supabase } from "./server.js";
import { sayWhen } from "./slots.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");

// Sends one email. "once" stops the same email going out twice. Never throws: returns true if it was sent.
export async function sendEmail({ once, to, from, subject, text, html, replyTo }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) {
    console.warn("Emails are not set up yet.");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": once },
      body: JSON.stringify({
        from: from || process.env.ALERT_FROM || "Review Gateway <bookings@reviewgateway.co.uk>",
        to: [to],
        subject: subject.replace(/[\r\n]+/g, " "),
        ...(replyTo?.includes("@") ? { reply_to: replyTo } : {}),
        text,
        html,
      }),
    });
    if (!res.ok) throw new Error(`email service said ${res.status}`);
    return true;
  } catch (err) {
    console.error("Email failed:", err?.message);
    return false;
  }
}

// One alert to the owner, laid out as a small table
export const emailOwner = ({ once, title, subject, rows, note = "", links, replyTo }) => sendEmail({
  once,
  to: process.env.ALERT_EMAIL,
  subject: `${title}: ${subject}`,
  replyTo,
  text: [title, rows.map((r) => r.join(": ")).join("\n"), note, links.map((l) => l.join(": ")).join("\n")].filter(Boolean).join("\n\n"),
  html: `<h2>${title}</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>${note ? `<p>${note}</p>` : ""}${links.map(([k, u]) => `<p><a href="${esc(u)}">${k}</a></p>`).join("")}`,
});

const TITLES = {
  booked: "New trial booking",
  requested: "Trial request outside your area",
  cancelled: "Trial visit cancelled",
};

export async function emailBooking(b, kind = b.status) {
  const when = sayWhen(b.slot_at);
  const start = Date.parse(b.slot_at);
  const where = `${b.address}, ${b.postcode}`;
  const calendar = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: `Trial visit: ${b.shop_name}`, dates: `${stamp(start)}/${stamp(start + 1800000)}`, location: where, details: `${b.contact_name}, ${b.contact}`,
  })}`;
  const sent = await emailOwner({
    once: `trial-${kind}/${b.id}`,
    title: TITLES[kind],
    subject: `${b.shop_name}, ${when}`,
    rows: [["When", when], ["Shop", b.shop_name], ["Name", b.contact_name], ["Contact", b.contact], ["Address", where], ...(b.agreed_at ? [["Stand", "Agreed to give it back if they don't pick a plan"]] : [])],
    note: kind === "requested" ? "This is not booked yet. Accept or decline it on your admin page, then let them know." : "",
    links: [...(kind === "booked" ? [["Add to Google Calendar", calendar]] : []), ["See all bookings", `${SITE_URL}/admin`]],
    replyTo: b.contact,
  });
  if (sent && kind !== "cancelled") {
    const { error } = await supabase.from("trial_bookings").update({ emailed_at: new Date().toISOString() }).eq("id", b.id);
    if (error) console.error("Could not mark the booking as emailed:", error.message);
  }
  return sent;
}
