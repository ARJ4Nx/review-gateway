// Everything that talks to Supabase or to our own server functions.
import { supabase } from "../supabaseClient";

export const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export async function fetchBizBySlug(slug) {
  const { data, error } = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchBizByUserId(userId) {
  const { data, error } = await supabase.from("businesses").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

// Owners can only change their Google review link from the app.
// The plan and review counters are locked in the database and only change through payments.
export async function updateGoogleLink(id, link) {
  const { error } = await supabase.from("businesses").update({ google_review_link: link }).eq("id", id);
  if (error) throw error;
}

export async function fetchReviews(businessId) {
  // Supabase sends at most 1,000 at a time, so busy shops need more than one trip
  const all = [];
  for (;;) {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(all.length, all.length + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

// How many reviews are saved but hidden, because a free shop has used all its free ones.
// The database decides this, so it can't be got around from the browser.
export async function fetchHeldCount() {
  const { data, error } = await supabase.rpc("held_review_count");
  if (error) throw error;
  return data || 0;
}

// A random id. The fallback is for older phones without crypto.randomUUID.
export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

export async function insertReview(businessId, slug, { id, rating, message, contact }) {
  const { error } = await supabase.from("reviews").insert({
    id, business_id: businessId, rating, message, customer_name: contact.name, customer_email: contact.email,
  });
  // 23505 means this review was saved on an earlier try, but the phone lost signal before hearing back
  if (error && error.code !== "23505") throw error;
  const { error: rpcError } = await supabase.rpc("increment_review_count", { p_slug: slug });
  // The review itself is already saved here, so a counter problem must not make the customer send it twice
  if (rpcError) console.error("Review saved, but the counter did not update:", rpcError.message);
}

// Asks our server to check if the owner of Review Gateway should get an email about this shop.
// Nobody waits for it, and a problem here never shows. The nightly job sends anything missed.
export function noticeShop(slug) {
  fetch("/api/notice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }), keepalive: true }).catch(() => {});
}

// Calls one of our server functions in /api as the logged-in user.
// With a body it sends a POST, without one it sends a GET.
export async function callApi(name, body) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`/api/${name}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${data.session?.access_token || ""}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(reply.error || "Something went wrong. Please try again.");
  return reply;
}
