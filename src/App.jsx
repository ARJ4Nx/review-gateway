import { useState, useEffect, useCallback } from "react";
import { Star, Store, ArrowRight, LogOut, Settings, BarChart3, MessageSquare, Copy, Check } from "lucide-react";
import { supabase } from "./supabaseClient";

// ---------- design tokens ----------
const T = {
  ink: "#20242F",
  inkSoft: "#565B6B",
  paper: "#F7F5F0",
  paperLine: "#E4DFD3",
  gold: "#D9A441",
  moss: "#3E7A5D",
  clay: "#B8563A",
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Inter:wght@400;500;600&display=swap');`;

// Live Stripe payment links. If you ever change a price in Stripe, make a new link and swap it in here.
const TIERS = {
  free: { name: "Free", price: "£0", limit: 30, period: "lifetime", blurb: "30 reviews, no time limit" },
  starter: {
    name: "Starter",
    price: "£5/mo",
    limit: 100,
    period: "month",
    blurb: "100 reviews a month",
    link: "https://buy.stripe.com/4gM7sM8Y106Qb6uaJK87K00",
  },
  growth: {
    name: "Growth",
    price: "£10/mo",
    limit: 300,
    period: "month",
    blurb: "300 reviews a month",
    link: "https://buy.stripe.com/aFa00k1vz7zi0rQ3hi87K01",
  },
  pro: {
    name: "Pro",
    price: "£20/mo",
    limit: 1000,
    period: "month",
    blurb: "1,000 reviews a month",
    link: "https://buy.stripe.com/8x27sMgqt7zi0rQ8BC87K02",
  },
};

const monthKey = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${m}`;
};

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function limitFor(biz) {
  const tier = TIERS[biz.tier] || TIERS.free;
  if (biz.tier === "free" || !biz.tier) return { count: biz.reviews_total || 0, limit: tier.limit, tier };
  const stale = biz.month_key !== monthKey();
  return { count: stale ? 0 : biz.reviews_this_month || 0, limit: tier.limit, tier };
}

// ---------- data layer (Supabase) ----------
async function fetchBizBySlug(slug) {
  const { data, error } = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}
async function fetchBizByUserId(userId) {
  const { data, error } = await supabase.from("businesses").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
// Owners can only change their Google review link from the app.
// The plan and review counters are locked in the database and only change through payments.
async function updateGoogleLink(id, link) {
  const { error } = await supabase.from("businesses").update({ google_review_link: link }).eq("id", id);
  if (error) throw error;
}
async function fetchReviews(businessId) {
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}
async function insertReview(businessId, slug, rating, message) {
  const { error } = await supabase.from("reviews").insert({ business_id: businessId, rating, message });
  if (error) throw error;
  const { error: rpcError } = await supabase.rpc("increment_review_count", { p_slug: slug });
  if (rpcError) throw rpcError;
}
async function makeUniqueSlug(name) {
  const base = slugify(name) || "business";
  let slug = base;
  let n = 1;
  while (await fetchBizBySlug(slug)) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}

// Calls one of our server functions in /api as the logged-in user.
// With a body it sends a POST, without one it sends a GET.
async function callApi(name, body) {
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

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

// ---------- shared UI bits ----------
function Stars({ value, onPick, size = 40 }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onClick={() => onPick(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", lineHeight: 0 }}
        >
          <Star size={size} fill={value >= n ? T.gold : "none"} color={value >= n ? T.gold : T.paperLine} strokeWidth={1.5} />
        </button>
      ))}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "block", marginBottom: 16 }}>
      <span style={{ display: "block", fontSize: 13, color: T.inkSoft, marginBottom: 6 }}>{label}</span>
      {children}
    </label>
  );
}

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  border: `1px solid ${T.paperLine}`,
  borderRadius: 6,
  fontSize: 15,
  fontFamily: "Inter, sans-serif",
  boxSizing: "border-box",
  background: "#fff",
};

const btnPrimary = {
  background: T.ink,
  color: "#fff",
  border: "none",
  borderRadius: 6,
  padding: "12px 22px",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
  fontFamily: "Inter, sans-serif",
};

const btnGhost = {
  background: "none",
  border: `1px solid ${T.paperLine}`,
  borderRadius: 6,
  padding: "10px 18px",
  fontSize: 14,
  cursor: "pointer",
  fontFamily: "Inter, sans-serif",
  color: T.ink,
};

const linkBtn = {
  background: "none",
  border: "none",
  padding: 0,
  color: T.ink,
  textDecoration: "underline",
  cursor: "pointer",
  fontSize: 13,
  fontFamily: "Inter, sans-serif",
};

function CenteredShell({ children }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: T.ink,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "Inter, sans-serif",
      }}
    >
      {children}
    </div>
  );
}

// ---------- legal pages ----------
// Put your support email between the quotes below when you have one. Until then the pages say how to get in touch another way.
const SUPPORT_EMAIL = "";
const BILLING_PORTAL = "https://billing.stripe.com/p/login/4gM7sM8Y106Qb6uaJK87K00";
const TERMS_UPDATED = "29 November 2026";
const PRIVACY_UPDATED = "19 December 2026";

function LegalLinks({ dark }) {
  const c = dark ? "#9BA1B0" : T.inkSoft;
  const a = { color: c, fontSize: 12, textDecoration: "underline", margin: "0 8px" };
  return (
    <div style={{ marginTop: 20, textAlign: "center" }}>
      <a href="?page=terms" style={a}>Terms</a>
      <a href="?page=privacy" style={a}>Privacy</a>
    </div>
  );
}

function LegalPage({ page }) {
  const h2 = { fontFamily: "Fraunces, serif", fontSize: 18, color: T.ink, margin: "28px 0 8px" };
  const p = { fontSize: 14, color: T.ink, lineHeight: 1.65, margin: "0 0 10px" };
  const li = { fontSize: 14, color: T.ink, lineHeight: 1.65, marginBottom: 6 };
  const contact = SUPPORT_EMAIL
    ? `email us at ${SUPPORT_EMAIL}`
    : "use the contact details on your Stripe receipt or invoice, or get in touch through the business that gave you the link";

  return (
    <div style={{ minHeight: "100vh", background: T.paper, fontFamily: "Inter, sans-serif", padding: "40px 20px" }}>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <a href="./" style={{ fontSize: 13, color: T.inkSoft }}>← Back to Review Gateway</a>

        {page === "privacy" ? (
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 28, color: T.ink, margin: "20px 0 4px" }}>Privacy Policy</h1>
            <p style={{ ...p, color: T.inkSoft }}>Last updated {PRIVACY_UPDATED}</p>

            <h2 style={h2}>Who we are</h2>
            <p style={p}>Review Gateway is a service that lets local businesses collect customer feedback. It decides how and why personal data is used, so under UK data protection law it is the "controller" for the data of business account holders. For customer feedback, the business that gave you the link is also responsible for how it uses what you tell it. To contact us, {contact}.</p>

            <h2 style={h2}>What we collect</h2>
            <p style={p}><b>Business account holders:</b></p>
            <ul>
              <li style={li}>Your email address and password (passwords are stored hashed, so we cannot read them).</li>
              <li style={li}>Your business name and Google review link.</li>
              <li style={li}>Your plan, and how many reviews you have collected.</li>
            </ul>
            <p style={p}><b>Customers leaving feedback:</b></p>
            <ul>
              <li style={li}>The star rating you choose and the time you chose it.</li>
              <li style={li}>If you rate 3 stars or below, the message you type. Please do not include personal details such as phone numbers or addresses in it.</li>
              <li style={li}>We do not ask for your name or email, and we do not use advertising cookies or trackers.</li>
            </ul>
            <p style={p}><b>Payments:</b> payments are handled by Stripe. Card details go straight to Stripe and we never see or store them. We receive confirmation that a payment was made.</p>

            <h2 style={h2}>Why we use it, and our legal basis</h2>
            <ul>
              <li style={li}>To run your account, show your dashboard and take payment. Basis: performing our contract with you.</li>
              <li style={li}>To pass customer feedback to the business it was meant for. Basis: our legitimate interests, and those of the business, in receiving feedback.</li>
              <li style={li}>To keep the service secure and working. Basis: legitimate interests.</li>
            </ul>

            <h2 style={h2}>Who we share it with</h2>
            <p style={p}>Only the companies that help us run the service: Supabase (database and login), Vercel (website hosting) and Stripe (payments). Feedback is shown only to the business it is for. We do not sell personal data.</p>

            <h2 style={h2}>Where it is stored</h2>
            <p style={p}>Some of these providers may process data outside the UK. Where they do, they use approved safeguards for international transfers.</p>

            <h2 style={h2}>How long we keep it</h2>
            <p style={p}>We keep account data while your account is open. If we set up an account for a business in advance, using its public contact details, and the business declines, the account and its details are deleted. Feedback is kept until the business deletes it or the account is closed. You can ask us to delete your data at any time. We keep payment records for as long as the law requires.</p>

            <h2 style={h2}>Your rights</h2>
            <p style={p}>You can ask to see, correct or delete your personal data, to restrict or object to how we use it, or to receive a copy. To do this, {contact}. If you are not happy with how we handle your data you can complain to the Information Commissioner's Office at ico.org.uk.</p>
          </div>
        ) : (
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 28, color: T.ink, margin: "20px 0 4px" }}>Terms of Service</h1>
            <p style={{ ...p, color: T.inkSoft }}>Last updated {TERMS_UPDATED}</p>

            <h2 style={h2}>The service</h2>
            <p style={p}>Review Gateway lets a business share a link or NFC card with customers, collect a star rating, send happy customers on to the business's Google review page, and receive private feedback from customers who had a poor experience. By creating an account you agree to these terms.</p>

            <h2 style={h2}>Your account</h2>
            <ul>
              <li style={li}>Give accurate details and keep your password safe. You are responsible for what happens on your account.</li>
              <li style={li}>You must be allowed to enter a contract for your business.</li>
            </ul>

            <h2 style={h2}>Plans and payment</h2>
            <ul>
              <li style={li}>The Free plan includes 30 reviews in total. Starter, Growth and Pro are monthly subscriptions at the prices shown on the Settings page, with the review allowance shown for each.</li>
              <li style={li}>Subscriptions are billed monthly in advance by Stripe and renew automatically until cancelled.</li>
              <li style={li}>You can cancel at any time from the link in Settings or in your Stripe receipt. Your plan then continues until the end of the period you have paid for, and your account moves back to Free afterwards.</li>
              <li style={li}>Payments already made are not refundable, except where the law says otherwise.</li>
            </ul>

            <h2 style={h2}>How you may use it</h2>
            <ul>
              <li style={li}>Follow Google's rules about reviews. You must not offer rewards for reviews, post fake reviews, or use the service to mislead people.</li>
              <li style={li}>Do not use the service for anything unlawful, to harass anyone, or to try to break or overload it.</li>
              <li style={li}>You are responsible for how you use the feedback you receive, including handling it lawfully.</li>
            </ul>

            <h2 style={h2}>Availability</h2>
            <p style={p}>We work to keep the service running but cannot promise it will always be available or error free. We may change or remove features, and will try to give notice of significant changes.</p>

            <h2 style={h2}>Our responsibility</h2>
            <p style={p}>Nothing in these terms limits liability that cannot lawfully be limited. Otherwise, the service is provided as it is, and our total liability to you is limited to the amount you paid us in the 12 months before the problem arose. We are not liable for lost profits or indirect losses.</p>

            <h2 style={h2}>Ending things</h2>
            <p style={p}>You can stop using the service at any time. We may suspend or close an account that breaks these terms.</p>

            <h2 style={h2}>General</h2>
            <p style={p}>These terms are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction. We may update these terms, and the date at the top will change when we do. Questions: {contact}. See also our <a href="?page=privacy" style={{ color: T.ink }}>Privacy Policy</a>.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- customer-facing flow ----------
function CustomerFlow({ slug, onExitDemo }) {
  const [biz, setBiz] = useState(undefined);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [stage, setStage] = useState("rate");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetchBizBySlug(slug).then(setBiz).catch(() => setBiz(null));
  }, [slug]);

  const submitReview = useCallback(
    async (finalRating, finalMessage) => {
      setSaving(true);
      setErr("");
      try {
        await insertReview(biz.id, slug, finalRating, finalMessage || "");
        return true;
      } catch (e) {
        setErr(e.message || "Something went wrong saving your review. Please try again.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [biz, slug]
  );

  if (biz === undefined) return <CenteredShell><p style={{ color: T.inkSoft }}>Loading…</p></CenteredShell>;
  if (biz === null) {
    return (
      <CenteredShell>
        <p style={{ color: "#fff", fontFamily: "Inter, sans-serif" }}>We couldn't find that business. Check the link and try again.</p>
        {onExitDemo && <button onClick={onExitDemo} style={{ ...btnGhost, marginTop: 16 }}>Back</button>}
      </CenteredShell>
    );
  }

  return (
    <CenteredShell>
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: "#fff" }}>{biz.name}</div>
      </div>

      <div style={{ background: T.paper, borderRadius: 12, padding: "40px 32px", width: 380, maxWidth: "90vw", boxSizing: "border-box" }}>
        {stage === "rate" && (
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 16, color: T.ink, marginBottom: 24 }}>How was your experience?</p>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 28 }}>
              <Stars value={rating} onPick={setRating} />
            </div>
            <button
              disabled={!rating}
              onClick={async () => {
                if (rating >= 4) {
                  const ok = await submitReview(rating, "");
                  if (ok) setStage("thanks-good");
                } else {
                  setStage("feedback");
                }
              }}
              style={{ ...btnPrimary, opacity: rating ? 1 : 0.4, width: "100%" }}
            >
              Continue
            </button>
            {err && <p style={{ color: T.clay, fontSize: 13, marginTop: 10 }}>{err}</p>}
          </div>
        )}

        {stage === "feedback" && (
          <div>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 16, color: T.ink, marginBottom: 4, fontWeight: 600 }}>Sorry to hear that.</p>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: T.inkSoft, marginBottom: 16 }}>
              Let us know what we can improve — it goes straight to the owner.
            </p>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="What happened?"
              style={{ ...inputStyle, resize: "vertical", marginBottom: 16 }}
            />
            <button
              disabled={saving}
              onClick={async () => {
                const ok = await submitReview(rating, message);
                if (ok) setStage("thanks-bad");
              }}
              style={{ ...btnPrimary, width: "100%" }}
            >
              {saving ? "Sending…" : "Send feedback"}
            </button>
            {err && <p style={{ color: T.clay, fontSize: 13, marginTop: 10 }}>{err}</p>}
          </div>
        )}

        {stage === "thanks-bad" && (
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.ink, marginBottom: 8 }}>Thank you.</p>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: T.inkSoft }}>
              Your feedback has been sent to {biz.name}. They'll use it to improve.
            </p>
          </div>
        )}

        {stage === "thanks-good" && (
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.ink, marginBottom: 8 }}>Thanks so much!</p>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: T.inkSoft, marginBottom: 20 }}>Mind sharing that on Google? It really helps.</p>
            <a
              href={biz.google_review_link || "#"}
              target="_blank"
              rel="noreferrer"
              style={{ ...btnPrimary, display: "inline-block", textDecoration: "none" }}
              onClick={(e) => { if (!biz.google_review_link) e.preventDefault(); }}
            >
              {biz.google_review_link ? "Leave a Google review" : "Google link not set up yet"}
            </a>
          </div>
        )}
      </div>

      {onExitDemo && (
        <button onClick={onExitDemo} style={{ ...btnGhost, marginTop: 24, background: "transparent", borderColor: "#454B5C", color: "#fff" }}>
          ← Back
        </button>
      )}
      <LegalLinks dark />
    </CenteredShell>
  );
}

// ---------- auth ----------
function AuthScreen({ mode, setMode, onAuthed, openAccount }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (!email || !password || (mode === "signup" && !name)) {
      setError("Fill in all fields.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;
        let userId = data.user?.id;

        if (!data.session) {
          const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
          if (signInError) throw new Error("Check your email to confirm your account, then log in.");
          userId = signInData.user.id;
        }
        if (!userId) throw new Error("Something went wrong creating your account. Try logging in instead.");

        const slug = await makeUniqueSlug(name);
        // Only these four fields are allowed at signup. The plan and counters use the database defaults (free, 0, 0).
        const { data: biz, error: insertError } = await supabase
          .from("businesses")
          .insert({
            user_id: userId,
            slug,
            name,
            google_review_link: "",
          })
          .select()
          .single();
        if (insertError) throw insertError;
        onAuthed(biz.slug);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        const opened = await openAccount(data.user);
        if (!opened) throw new Error("No business found for this account.");
      }
    } catch (e) {
      setError(e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <CenteredShell>
      <div style={{ background: T.paper, borderRadius: 12, padding: 36, width: 380, maxWidth: "90vw", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 24 }}>
          <Store size={20} color={T.ink} />
          <span style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.ink }}>
            {mode === "signup" ? "Create your account" : "Log in"}
          </span>
        </div>

        {mode === "signup" && (
          <Field label="Business name">
            <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="The Corner Cafe" />
          </Field>
        )}
        <Field label="Email">
          <input style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" />
        </Field>
        <Field label="Password">
          <input type="password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </Field>

        {error && <p style={{ color: T.clay, fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button onClick={submit} disabled={busy} style={{ ...btnPrimary, width: "100%", marginTop: 4 }}>
          {busy ? "Working…" : mode === "signup" ? "Create account" : "Log in"}
        </button>

        {mode === "signup" && (
          <p style={{ fontSize: 12, color: T.inkSoft, marginTop: 12, textAlign: "center" }}>
            By creating an account you agree to our <a href="?page=terms" style={{ color: T.ink }}>Terms</a> and{" "}
            <a href="?page=privacy" style={{ color: T.ink }}>Privacy Policy</a>.
          </p>
        )}

        <p style={{ fontSize: 13, color: T.inkSoft, marginTop: 16, textAlign: "center" }}>
          {mode === "signup" ? "Already have an account? " : "New here? "}
          <button
            onClick={() => setMode(mode === "signup" ? "login" : "signup")}
            style={{ background: "none", border: "none", color: T.ink, textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
          >
            {mode === "signup" ? "Log in" : "Create one"}
          </button>
        </p>
      </div>
    </CenteredShell>
  );
}

// ---------- first login on a pre-made account ----------
// The owner cannot reach the dashboard until this is done. The server checks everything again.
function ClaimScreen({ user, onClaimed, onLogout, onNeedLogin }) {
  const [email, setEmail] = useState(user.email || "");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password || !again) return setError("Fill in all fields.");
    if (password.length < 10) return setError("Your password needs at least 10 characters.");
    if (password !== again) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      const saved = await callApi("claim-account", { email, password });
      // The old login has ended, so log straight back in with the new details
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: saved.email, password });
      if (signInError) {
        onNeedLogin();
        return;
      }
      await onClaimed(data.user);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  return (
    <CenteredShell>
      <form onSubmit={submit} style={{ background: T.paper, borderRadius: 12, padding: 36, width: 380, maxWidth: "90vw", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Store size={20} color={T.ink} />
          <span style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.ink }}>Welcome! Make it yours</span>
        </div>
        <p style={{ fontSize: 14, color: T.inkSoft, margin: "0 0 20px", lineHeight: 1.5 }}>
          Choose your own password and check your email. You'll use these to log in from now on.
        </p>

        <Field label="Your email">
          <input type="email" autoComplete="username" style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" />
        </Field>
        <Field label="New password (at least 10 characters)">
          <input type={type} autoComplete="new-password" style={inputStyle} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Type the new password again">
          <input type={type} autoComplete="new-password" style={inputStyle} value={again} onChange={(e) => setAgain(e.target.value)} />
        </Field>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: T.inkSoft, marginBottom: 16, cursor: "pointer" }}>
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
        </label>

        {error && <p role="alert" style={{ color: T.clay, fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button type="submit" disabled={busy} style={{ ...btnPrimary, width: "100%" }}>
          {busy ? "Saving…" : "Save and open my dashboard"}
        </button>
        <p style={{ fontSize: 12, color: T.inkSoft, marginTop: 12, textAlign: "center" }}>
          By continuing you agree to our <a href="?page=terms" style={{ color: T.ink }}>Terms</a> and{" "}
          <a href="?page=privacy" style={{ color: T.ink }}>Privacy Policy</a>.
        </p>
        <p style={{ margin: "12px 0 0", textAlign: "center" }}>
          <button type="button" onClick={onLogout} style={linkBtn}>Log out</button>
        </p>
      </form>
    </CenteredShell>
  );
}

// ---------- admin page ----------
const ADMIN_STATUS = {
  waiting: { label: "Waiting", color: T.gold, note: "Still on the temporary password" },
  claimed: { label: "Claimed", color: T.moss, note: "The owner has taken it over" },
  self: { label: "Signed up", color: T.inkSoft, note: "Made their own account on the site" },
};

const shortDate = (iso) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Never";

function CopyRow({ label, value }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 13, color: T.inkSoft, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input readOnly aria-label={label} value={value} style={{ ...inputStyle, minWidth: 0 }} />
        <button
          type="button"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={async () => {
            await copyText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          style={{ ...btnGhost, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function AdminRow({ biz, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = ADMIN_STATUS[biz.status];
  const tier = TIERS[biz.tier] || TIERS.free;

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await callApi("admin-delete-business", { businessId: biz.id });
      onDeleted(biz);
    } catch (e) {
      setError(e.message || "Couldn't delete it. Try again.");
      setBusy(false);
    }
  };

  return (
    <div style={{ background: "#fff", border: `1px solid ${T.paperLine}`, borderRadius: 8, padding: 16, marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 240px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
            <span style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.ink, overflowWrap: "anywhere" }}>{biz.name}</span>
            <span title={status.note} style={{ fontSize: 12, fontWeight: 600, color: T.ink, border: `1px solid ${status.color}`, borderRadius: 999, padding: "2px 10px" }}>
              {status.label}
            </span>
          </div>
          <div style={{ fontSize: 13, color: T.inkSoft, overflowWrap: "anywhere", lineHeight: 1.6 }}>
            {biz.email || "No login"}
            <br />
            <a href={biz.link} target="_blank" rel="noreferrer" style={{ color: T.ink }}>Customer link</a>
            {` · ${tier.name} plan · ${biz.reviewCount} review${biz.reviewCount === 1 ? "" : "s"}`}
            <br />
            {`Made ${shortDate(biz.createdAt)} · Last login: ${shortDate(biz.lastSignIn)}`}
          </div>
        </div>
        {!confirming && (
          <button type="button" aria-label={`Delete ${biz.name}`} onClick={() => setConfirming(true)} style={{ ...btnGhost, color: T.clay }}>Delete</button>
        )}
      </div>

      {confirming && (
        <div style={{ background: "#F1E3DC", border: `1px solid ${T.clay}`, borderRadius: 8, padding: 14, marginTop: 12 }}>
          <p style={{ fontSize: 14, color: T.ink, margin: "0 0 12px", lineHeight: 1.5 }}>
            Delete <b>{biz.name}</b>? This removes the login, the business and all its reviews. You can't undo it.
            {biz.tier !== "free" && <b> They are on a paid plan. Cancel their subscription in Stripe first, or they will keep being charged.</b>}
          </p>
          {error && <p role="alert" style={{ color: T.clay, fontSize: 13, margin: "0 0 12px" }}>{error}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" disabled={busy} onClick={remove} style={{ ...btnPrimary, background: T.clay, padding: "10px 18px", fontSize: 14 }}>
              {busy ? "Deleting…" : "Yes, delete it"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} style={btnGhost}>Keep it</button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminPage({ onLogout }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [googleLink, setGoogleLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState(null);
  const [list, setList] = useState(null);
  const [listError, setListError] = useState("");

  const loadList = useCallback(async () => {
    setListError("");
    try {
      setList((await callApi("admin-list-businesses")).businesses);
    } catch (e) {
      setListError(e.message || "Couldn't load the accounts.");
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const create = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim()) return setError("Add the business name and their email.");
    setBusy(true);
    try {
      setMade(await callApi("admin-create-business", { name, email, googleLink }));
      setName("");
      setEmail("");
      setGoogleLink("");
      loadList();
    } catch (err) {
      setError(err.message || "Couldn't create the account. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const card = { background: "#fff", border: `1px solid ${T.paperLine}`, borderRadius: 12, padding: 24, marginBottom: 24 };
  const h2 = { fontFamily: "Fraunces, serif", fontSize: 18, color: T.ink, margin: "0 0 16px" };

  return (
    <div style={{ minHeight: "100vh", background: T.paper, fontFamily: "Inter, sans-serif", padding: "32px 20px", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.ink, margin: 0 }}>Shop accounts</h1>
          <button type="button" onClick={onLogout} style={{ ...btnGhost, display: "flex", alignItems: "center", gap: 8 }}><LogOut size={16} /> Log out</button>
        </div>

        <form onSubmit={create} style={card}>
          <h2 style={h2}>Make a new account</h2>
          <Field label="Business name">
            <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="The Corner Cafe" />
          </Field>
          <Field label="Their business email">
            <input type="email" autoComplete="off" style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hello@thecornercafe.co.uk" />
          </Field>
          <Field label="Google review link (you can add this later)">
            <input style={inputStyle} value={googleLink} onChange={(e) => setGoogleLink(e.target.value)} placeholder="https://g.page/r/..." />
          </Field>
          {error && <p role="alert" style={{ color: T.clay, fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <button type="submit" disabled={busy} style={{ ...btnPrimary, width: "100%" }}>{busy ? "Creating…" : "Create account"}</button>
        </form>

        {made && (
          <div style={{ ...card, borderColor: T.moss }}>
            <h2 style={h2}>{made.name} is ready</h2>
            <CopyRow label="Login email" value={made.email} />
            <CopyRow label="Temporary password" value={made.password} />
            <CopyRow label="Customer link (for the NFC card)" value={made.link} />
            <p style={{ fontSize: 13, color: T.inkSoft, margin: 0, lineHeight: 1.5 }}>
              They need to log in and choose a new password within 24 hours, or the account is deleted.
            </p>
          </div>
        )}

        <h2 style={h2}>All accounts{list ? ` (${list.length})` : ""}</h2>
        {listError && (
          <p role="alert" style={{ color: T.clay, fontSize: 14 }}>
            {listError} <button type="button" onClick={loadList} style={linkBtn}>Try again</button>
          </p>
        )}
        {!list && !listError && <p style={{ fontSize: 14, color: T.inkSoft }}>Loading…</p>}
        {list && !list.length && <p style={{ fontSize: 14, color: T.inkSoft }}>No accounts yet. Make your first one above.</p>}
        {list?.map((b) => (
          <AdminRow
            key={b.id}
            biz={b}
            onDeleted={(gone) => {
              setList((all) => all.filter((x) => x.id !== gone.id));
              setMade((m) => (m?.slug === gone.slug ? null : m));
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ---------- dashboard ----------
function Dashboard({ slug, onLogout }) {
  const [biz, setBiz] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [tab, setTab] = useState("overview");
  const [copied, setCopied] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [saveError, setSaveError] = useState("");

  const refresh = useCallback(async () => {
    const b = await fetchBizBySlug(slug);
    setBiz(b);
    setLinkDraft(b?.google_review_link || "");
    if (b) setReviews(await fetchReviews(b.id));
  }, [slug]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!biz) return <CenteredShell><p style={{ color: "#fff" }}>Loading…</p></CenteredShell>;

  const { count, limit, tier } = limitFor(biz);
  const onPaidPlan = biz.tier && biz.tier !== "free";
  const good = reviews.filter((r) => r.rating >= 4).length;
  const bad = reviews.length - good;
  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : "—";
  const baseUrl = window.location.href.split("?")[0].split("#")[0];
  const shareUrl = `${baseUrl}?biz=${biz.slug}`;

  const copyLink = async () => {
    await copyText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const nav = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "reviews", label: "Reviews", icon: MessageSquare },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: T.paper, fontFamily: "Inter, sans-serif" }}>
      <div style={{ width: 220, background: T.ink, color: "#fff", padding: "28px 18px", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 19, marginBottom: 4 }}>{biz.name}</div>
        <div style={{ fontSize: 12, color: "#9BA1B0", marginBottom: 32 }}>{tier.name} plan</div>
        {nav.map((n) => (
          <button
            key={n.id}
            onClick={() => setTab(n.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: tab === n.id ? "rgba(255,255,255,0.1)" : "transparent",
              border: "none",
              color: "#fff",
              padding: "10px 12px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 14,
              marginBottom: 4,
              textAlign: "left",
              fontFamily: "Inter, sans-serif",
            }}
          >
            <n.icon size={16} /> {n.label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            onLogout();
          }}
          style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", color: "#9BA1B0", cursor: "pointer", fontSize: 14, padding: "10px 12px" }}
        >
          <LogOut size={16} /> Log out
        </button>
      </div>

      <div style={{ flex: 1, padding: "36px 44px", boxSizing: "border-box", maxWidth: 900 }}>
        {count >= limit && (
          <div style={{ background: "#F1E3DC", border: `1px solid ${T.clay}`, borderRadius: 8, padding: "12px 16px", marginBottom: 24, fontSize: 14, color: T.ink }}>
            You've used {count} of {limit} reviews {tier.period === "lifetime" ? "on the free plan" : "this month"}. New reviews are still being collected
            {onPaidPlan ? ". To move to a bigger plan, contact support." : ", but "}
            {!onPaidPlan && (
              <>
                <button onClick={() => setTab("settings")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: T.ink, fontWeight: 600, padding: 0, fontSize: 14 }}>
                  upgrade your plan
                </button>{" "}
                to keep growing without limits.
              </>
            )}
          </div>
        )}

        {tab === "overview" && (
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.ink, marginBottom: 28 }}>Overview</h1>
            <div style={{ display: "flex", gap: 40, marginBottom: 36, flexWrap: "wrap" }}>
              <Stat label="Total reviews" value={reviews.length} />
              <Stat label="Average rating" value={avg} />
              <Stat label="Positive (4–5★)" value={good} color={T.moss} />
              <Stat label="Needs attention (≤3★)" value={bad} color={T.clay} />
              <Stat label={`Used this ${tier.period}`} value={`${count} / ${limit}`} />
            </div>
            <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 18, color: T.ink, marginBottom: 12 }}>Latest feedback</h2>
            <ReviewList reviews={reviews.slice(0, 4)} />
          </div>
        )}

        {tab === "reviews" && (
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.ink, marginBottom: 24 }}>Reviews</h1>
            <ReviewList reviews={reviews} />
          </div>
        )}

        {tab === "settings" && (
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.ink, marginBottom: 24 }}>Settings</h1>

            <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 16, color: T.ink, marginBottom: 10 }}>Your customer link</h2>
            <p style={{ fontSize: 13, color: T.inkSoft, marginBottom: 10 }}>Put this on your NFC card, or share it directly.</p>
            <div style={{ display: "flex", gap: 8, marginBottom: 8, maxWidth: 480 }}>
              <input readOnly value={shareUrl} style={{ ...inputStyle, background: "#fff" }} />
              <button onClick={copyLink} style={{ ...btnGhost, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p style={{ fontSize: 12, color: T.inkSoft, marginBottom: 28 }}>Give a different link to each business by changing the part after "?biz=".</p>

            <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 16, color: T.ink, marginBottom: 10 }}>Google review link</h2>
            <p style={{ fontSize: 13, color: T.inkSoft, marginBottom: 10 }}>Happy customers (4–5★) are sent here.</p>
            <div style={{ display: "flex", gap: 8, marginBottom: saveError ? 8 : 28, maxWidth: 480 }}>
              <input value={linkDraft} onChange={(e) => setLinkDraft(e.target.value)} placeholder="https://g.page/r/..." style={inputStyle} />
              <button
                onClick={async () => {
                  setSaveError("");
                  try {
                    await updateGoogleLink(biz.id, linkDraft);
                    refresh();
                  } catch (e) {
                    setSaveError(e.message || "Couldn't save the link. Try again.");
                  }
                }}
                style={btnPrimary}
              >
                Save
              </button>
            </div>
            {saveError && <p style={{ color: T.clay, fontSize: 13, marginBottom: 28 }}>{saveError}</p>}

            <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 16, color: T.ink, marginBottom: 10 }}>Plan</h2>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              {Object.entries(TIERS).map(([id, t]) => (
                <div key={id} style={{ border: `1px solid ${biz.tier === id ? T.ink : T.paperLine}`, borderRadius: 8, padding: 18, width: 160, background: "#fff" }}>
                  <div style={{ fontFamily: "Fraunces, serif", fontSize: 17, marginBottom: 4 }}>{t.name}</div>
                  <div style={{ fontSize: 14, color: T.inkSoft, marginBottom: 10 }}>{t.price}</div>
                  <div style={{ fontSize: 12, color: T.inkSoft, marginBottom: 14 }}>{t.blurb}</div>
                  {biz.tier === id ? (
                    <span style={{ fontSize: 12, color: T.moss, fontWeight: 600 }}>Current plan</span>
                  ) : id === "free" ? null : onPaidPlan ? (
                    <span style={{ fontSize: 12, color: T.inkSoft }}>Contact support to change plan</span>
                  ) : (
                    <a
                      href={`${t.link}?client_reference_id=${biz.id}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ ...btnGhost, fontSize: 13, padding: "6px 12px", display: "inline-block", textDecoration: "none" }}
                    >
                      Upgrade
                    </a>
                  )}
                </div>
              ))}
            </div>
            <p style={{ fontSize: 12, color: T.inkSoft, marginTop: 14 }}>
              Upgrading takes you to a secure Stripe checkout page. Your plan updates automatically once payment goes through. Refresh this page if it doesn't update within a few seconds.
            </p>
            {onPaidPlan && (
              <p style={{ fontSize: 13, marginTop: 10 }}>
                <a href={BILLING_PORTAL} target="_blank" rel="noreferrer" style={{ color: T.ink }}>
                  Manage or cancel your subscription
                </a>
                <span style={{ color: T.inkSoft }}> (you'll be asked for the email you paid with)</span>
              </p>
            )}
            <LegalLinks />
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 32, color: color || T.ink }}>{value}</div>
      <div style={{ fontSize: 13, color: T.inkSoft }}>{label}</div>
    </div>
  );
}

function ReviewList({ reviews }) {
  if (!reviews.length) {
    return <p style={{ fontSize: 14, color: T.inkSoft }}>No reviews yet. Share your customer link to start collecting feedback.</p>;
  }
  return (
    <div>
      {reviews.map((r) => (
        <div key={r.id} style={{ borderBottom: `1px solid ${T.paperLine}`, padding: "14px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: r.message ? 6 : 0 }}>
            <Stars value={r.rating} onPick={() => {}} size={16} />
            <span style={{ fontSize: 12, color: T.inkSoft }}>{new Date(r.created_at).toLocaleDateString()}</span>
          </div>
          {r.message && <p style={{ fontSize: 14, color: T.ink, margin: 0 }}>{r.message}</p>}
        </div>
      ))}
    </div>
  );
}

// ---------- landing ----------
function Landing({ goSignup, goLogin, goDemo }) {
  const [demoSlug, setDemoSlug] = useState("");
  return (
    <CenteredShell>
      <div style={{ textAlign: "center", marginBottom: 36 }}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 34, color: "#fff", marginBottom: 8 }}>Review Gateway</div>
        <div style={{ fontSize: 15, color: "#9BA1B0" }}>Catch problems privately. Send happy customers to Google.</div>
      </div>
      <div style={{ background: T.paper, borderRadius: 12, padding: 32, width: 380, maxWidth: "90vw", boxSizing: "border-box" }}>
        <button onClick={goSignup} style={{ ...btnPrimary, width: "100%", marginBottom: 10 }}>Create a business account</button>
        <button onClick={goLogin} style={{ ...btnGhost, width: "100%", marginBottom: 24 }}>Log in</button>
        <div style={{ borderTop: `1px solid ${T.paperLine}`, paddingTop: 20 }}>
          <p style={{ fontSize: 13, color: T.inkSoft, marginBottom: 8 }}>Try the customer view for a business link:</p>
          <div style={{ display: "flex", gap: 8 }}>
            <input value={demoSlug} onChange={(e) => setDemoSlug(e.target.value)} placeholder="the-corner-cafe" style={inputStyle} />
            <button onClick={() => demoSlug && goDemo(slugify(demoSlug))} style={btnGhost}>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
      <LegalLinks dark />
    </CenteredShell>
  );
}

// ---------- app root ----------
export default function App() {
  const [screen, setScreen] = useState("checking"); // checking | landing | signup | login | claim | admin | dashboard | customer | legal
  const [slug, setSlug] = useState(null);
  const [claimUser, setClaimUser] = useState(null);

  // Sends a logged-in person to the right screen. Returns false if they have no business.
  // These flags live in app_metadata, which only the server can change.
  const openAccount = useCallback(async (user) => {
    if (user.app_metadata?.must_change_password === true) {
      setClaimUser(user);
      setScreen("claim");
      return true;
    }
    if (user.app_metadata?.is_admin === true) {
      setScreen("admin");
      return true;
    }
    const biz = await fetchBizByUserId(user.id);
    if (!biz) return false;
    setSlug(biz.slug);
    setScreen("dashboard");
    return true;
  }, []);

  const logOut = async () => {
    await supabase.auth.signOut();
    setClaimUser(null);
    setSlug(null);
    setScreen("landing");
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pageParam = params.get("page");
    if (pageParam === "terms" || pageParam === "privacy") {
      setScreen("legal");
      return;
    }
    const bizParam = params.get("biz");
    if (bizParam) {
      setSlug(bizParam);
      setScreen("customer");
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        // Ask Supabase for the latest details, because the copy saved in the browser can be old
        const { data: fresh } = await supabase.auth.getUser();
        if (await openAccount(fresh?.user || data.session.user)) return;
      }
      setScreen(pageParam === "admin" ? "login" : "landing");
    });
  }, [openAccount]);

  if (screen === "checking") {
    return <CenteredShell><p style={{ color: "#fff" }}>Loading…</p></CenteredShell>;
  }

  return (
    <>
      <style>{FONT_IMPORT}</style>
      {screen === "legal" && (
        <LegalPage page={new URLSearchParams(window.location.search).get("page")} />
      )}
      {screen === "landing" && (
        <Landing
          goSignup={() => setScreen("signup")}
          goLogin={() => setScreen("login")}
          goDemo={(s) => { setSlug(s); setScreen("customer"); }}
        />
      )}
      {(screen === "signup" || screen === "login") && (
        <AuthScreen
          mode={screen}
          setMode={(m) => setScreen(m)}
          onAuthed={(s) => { setSlug(s); setScreen("dashboard"); }}
          openAccount={openAccount}
        />
      )}
      {screen === "claim" && claimUser && (
        <ClaimScreen
          user={claimUser}
          onClaimed={openAccount}
          onLogout={logOut}
          onNeedLogin={() => { setClaimUser(null); setScreen("login"); }}
        />
      )}
      {screen === "admin" && <AdminPage onLogout={logOut} />}
      {screen === "dashboard" && slug && (
        <Dashboard slug={slug} onLogout={() => { setSlug(null); setScreen("landing"); }} />
      )}
      {screen === "customer" && slug && (
        <CustomerFlow slug={slug} onExitDemo={() => { setSlug(null); setScreen("landing"); }} />
      )}
    </>
  );
}
