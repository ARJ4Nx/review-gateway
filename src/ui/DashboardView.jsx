// The owner's dashboard. The live dashboard and the phone on the website both use this exact file.
import { useMemo, useState } from "react";
import { LayoutGrid, MessageSquare, Settings, LogOut } from "lucide-react";
import "./dashboard.css";
import { CopyRow, Mark, Stars, StarIcon } from "./bits.jsx";
import LegalLinks from "./LegalLinks.jsx";
import { emailOk } from "../lib/contact.js";
import { BILLING_PORTAL, SUPPORT_EMAIL, TIERS, limitFor } from "../lib/plans.js";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "reviews", label: "Reviews", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];
const DAY = 86400000;
const DAYS = 14;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function when(iso) {
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (d >= start) return `Today, ${time}`;
  if (d >= start - DAY) return `Yesterday, ${time}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === start.getFullYear() ? undefined : "numeric" });
}

function ReviewList({ reviews }) {
  return (
    <ul className="db__list">
      {reviews.map((r) => (
        <li key={r.id}>
          <div><Stars value={r.rating} size={17} /><time dateTime={r.created_at}>{when(r.created_at)}</time></div>
          {r.message && <p>{r.message}</p>}
          {(r.customer_name || r.customer_email) && (
            <p className="db__who">
              {r.customer_name && <b>{r.customer_name}</b>}
              {r.customer_email && (emailOk(r.customer_email) ? <a href={`mailto:${r.customer_email}`}>{r.customer_email}</a> : r.customer_email)}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function Rhythm({ reviews }) {
  const days = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const out = Array.from({ length: DAYS }, (_, i) => {
      const date = new Date(start);
      date.setDate(date.getDate() - (DAYS - 1 - i));
      return { date, good: 0, low: 0 };
    });
    const byDay = new Map(out.map((d) => [d.date.toDateString(), d]));
    for (const r of reviews) {
      const d = byDay.get(new Date(r.created_at).toDateString());
      if (d) d[r.rating >= 4 ? "good" : "low"] += 1;
    }
    return out;
  }, [reviews]);
  const max = Math.max(4, ...days.map((d) => d.good + d.low));
  const total = days.reduce((s, d) => s + d.good + d.low, 0);
  const label = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <figure className="db__rhythm">
      <figcaption>Last 14 days <b>{plural(total, "review")}</b></figcaption>
      <div className="db__days" role="img" aria-label={`${plural(total, "review")} in the last 14 days, ${days.reduce((s, d) => s + d.low, 0)} of them 3 stars or fewer`}>
        {days.map((d) => (
          <span key={d.date} title={`${label(d.date)}: ${plural(d.good + d.low, "review")}`}>
            {d.good > 0 && <i style={{ "--h": d.good / max }} />}
            {d.low > 0 && <i data-low style={{ "--h": d.low / max }} />}
            {d.good + d.low === 0 && <i data-none />}
          </span>
        ))}
      </div>
      <div className="db__axis" aria-hidden="true"><span>{label(days[0].date)}</span><span>Today</span></div>
      <div className="db__key" aria-hidden="true"><span>4 or 5 stars</span><span data-low>3 or fewer</span></div>
    </figure>
  );
}

function Overview({ biz, reviews, shareUrl, setTab }) {
  const { count, limit, tier } = limitFor(biz);
  const low = reviews.filter((r) => r.rating <= 3);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  if (!reviews.length) {
    return (
      <>
        <h1 className="db__title">Overview</h1>
        <section className="db__panel db__empty">
          <Mark size={44} />
          <h2>No reviews yet</h2>
          <p>Tap your stand with a phone to try it, or send customers this link.</p>
          <CopyRow label="Customer link" value={shareUrl} hideLabel />
        </section>
      </>
    );
  }

  return (
    <>
      <h1 className="db__title">Overview</h1>
      <div className="db__grid">
        <section className="db__panel db__score">
          <div className="db__avg">
            <p className="db__big">{avg.toFixed(1)}</p>
            <div><Stars value={avg} size={20} /><p>from {plural(reviews.length, "review")}</p></div>
          </div>
          <ul className="db__split">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = reviews.filter((r) => r.rating === n).length;
              return (
                <li key={n}>
                  <span>{n}<StarIcon size={12} /></span>
                  <i data-low={n <= 3 || undefined}><b style={{ transform: `scaleX(${c / reviews.length})` }} /></i>
                  <span>{c}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="db__panel db__chart"><Rhythm reviews={reviews} /></section>

        <section className="db__panel db__look">
          <header>
            <h2>Needs attention</h2>
            {low.length > 3 && <button type="button" className="link" onClick={() => setTab("reviews", "low")}>See all {low.length}</button>}
          </header>
          {low.length ? <ReviewList reviews={low.slice(0, 3)} /> : <p className="db__quiet">Nothing at 3 stars or below.</p>}
        </section>

        <section className="db__panel db__latest">
          <header>
            <h2>Latest</h2>
            {reviews.length > 4 && <button type="button" className="link" onClick={() => setTab("reviews", "all")}>See all {reviews.length}</button>}
          </header>
          <ReviewList reviews={reviews.slice(0, 4)} />
        </section>

        <section className="db__panel db__use">
          <h2>{tier.name} plan</h2>
          <p><b>{tier.period === "month" ? count : Math.min(count, limit)}</b> of {limit.toLocaleString("en-GB")} reviews used{tier.period === "month" ? " this month" : ""}</p>
          <i role="presentation"><b style={{ transform: `scaleX(${Math.min(1, count / limit)})` }} /></i>
        </section>
      </div>
    </>
  );
}

function Reviews({ reviews, filter, setFilter }) {
  const sets = { all: reviews, low: reviews.filter((r) => r.rating <= 3), good: reviews.filter((r) => r.rating >= 4) };
  const names = { all: "All", low: "Needs attention", good: "Positive" };
  return (
    <>
      <h1 className="db__title">Reviews</h1>
      <div className="db__seg" role="group" aria-label="Show">
        {Object.keys(sets).map((k) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{names[k]} <span>{sets[k].length}</span></button>
        ))}
      </div>
      <section className="db__panel">
        {sets[filter].length ? <ReviewList reviews={sets[filter]} /> : (
          <p className="db__quiet">{reviews.length ? "None here." : "No reviews yet. Share your customer link to start collecting feedback."}</p>
        )}
      </section>
      {reviews.some((r) => r.customer_email) && <p className="db__note">Use a customer's email to reply to their review. Don't send them offers unless they've said yes to that.</p>}
    </>
  );
}

function SettingsTab({ biz, shareUrl, onSaveLink }) {
  const onPaidPlan = Boolean(biz.tier) && biz.tier !== "free";
  const [link, setLink] = useState(biz.google_review_link || "");
  const [state, setState] = useState("idle"); // idle | saving | saved | an error message

  const save = async (e) => {
    e.preventDefault();
    const value = link.trim();
    if (value && !/^https:\/\/\S+$/i.test(value)) return setState("The link must start with https://");
    setState("saving");
    try {
      await onSaveLink(value);
      setState("saved");
    } catch {
      setState("Couldn't save the link. Try again.");
    }
  };

  return (
    <>
      <h1 className="db__title">Settings</h1>
      <div className="db__stack">
        <section className="db__panel">
          <h2>Your customer link</h2>
          <p className="db__help">This opens your rating page. It goes on your stand, and you can share it directly.</p>
          <CopyRow label="Customer link" value={shareUrl} hideLabel />
        </section>

        <section className="db__panel">
          <h2>Google review link</h2>
          <p className="db__help">Customers who give 4 or 5 stars are shown a button that opens this.</p>
          <form className="copyrow__in" onSubmit={save}>
            <input className="input" aria-label="Google review link" inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setState("idle"); }} placeholder="https://g.page/r/..." />
            <button type="submit" className="btn" disabled={state === "saving"}>{state === "saving" ? "Saving" : state === "saved" ? "Saved" : "Save"}</button>
          </form>
          {!["idle", "saving", "saved"].includes(state) && <p className="error" role="alert">{state}</p>}
        </section>

        <section className="db__panel">
          <h2>Plan</h2>
          <ul className="db__plans">
            {Object.entries(TIERS).map(([id, t]) => {
              const current = TIERS[biz.tier] ? biz.tier === id : id === "free";
              return (
                <li key={id} data-on={current || undefined}>
                  <div><h3>{t.name}</h3><p>{t.blurb}</p></div>
                  <span className="db__price">{t.price}</span>
                  {current ? (
                    <span className="db__current">Current plan</span>
                  ) : id === "free" ? <span /> : onPaidPlan ? (
                    <a className="db__contact" href={`mailto:${SUPPORT_EMAIL}`}>Email us to change</a>
                  ) : (
                    <a className="btn btn--small" href={`${t.link}?client_reference_id=${biz.id}`} target="_blank" rel="noreferrer">Upgrade<span className="sr"> to {t.name}</span></a>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="db__help">
            Upgrading opens a secure Stripe checkout page. Your plan changes by itself once payment goes through. Refresh this page if it doesn't change within a few seconds.
          </p>
          {onPaidPlan && (
            <p className="db__help">
              <a href={BILLING_PORTAL} target="_blank" rel="noreferrer">Manage or cancel your subscription</a>. You'll be asked for the email you paid with.
            </p>
          )}
        </section>
        <p className="db__legal"><LegalLinks /></p>
      </div>
    </>
  );
}

// The live dashboard passes in tab and onTab, so each tab has its own address. The phone on the website keeps its own.
export default function DashboardView({ biz, reviews, held = 0, shareUrl, onSaveLink, onLogout, tab: urlTab, onTab }) {
  const [ownTab, setOwnTab] = useState("overview");
  const tab = urlTab || ownTab;
  const setTabOnly = onTab || setOwnTab;
  const [filter, setFilter] = useState("all");
  const setTab = (t, f) => { setTabOnly(t); if (f) setFilter(f); };
  const { count, limit, tier } = limitFor(biz);
  const onPaidPlan = Boolean(biz.tier) && biz.tier !== "free";

  return (
    <div className="db mist">
      <div className="db__shell">
        <nav className="db__nav glass" aria-label="Dashboard">
          <p className="db__brand"><Mark size={22} /><span>{biz.name}</span></p>
          {NAV.map((n) => (
            <button key={n.id} type="button" aria-current={tab === n.id ? "page" : undefined} onClick={() => tab !== n.id && setTab(n.id)}>
              <n.icon size={20} strokeWidth={1.9} /><span>{n.label}</span>
            </button>
          ))}
          <button type="button" className="db__out" onClick={onLogout}><LogOut size={20} strokeWidth={1.9} /><span>Log out</span></button>
        </nav>

        <main className="db__main" key={tab}>
          <p className="db__name">{biz.name}</p>
          {onPaidPlan && count >= limit && (
            <p className="db__limit">
              You've used {count} of {limit} reviews this month. New ones are still being collected. To move to a bigger plan, <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>email us</a>.
            </p>
          )}
          {!onPaidPlan && (held > 0 || count >= limit) && (
            <section className="db__limit db__held">
              <h2>{held > 0 ? `${plural(held, "new review")} waiting for you` : `You've used your ${limit} free reviews`}</h2>
              <p>
                {held > 0 ? `You've used your ${limit} free reviews. We're still saving new ones, and you'll see them all as soon as you pick a plan.` : "Your stand still works, and we'll save any new reviews. You'll need a plan to see them."}
                {" "}The ones you have now stay here either way.
              </p>
              {tab !== "settings" && <button type="button" className="btn btn--small" onClick={() => setTab("settings")}>Choose a plan</button>}
              <p>Don't want one? <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>Email us</a> and we'll collect the stand.</p>
            </section>
          )}
          {tab === "overview" && <Overview biz={biz} reviews={reviews} shareUrl={shareUrl} setTab={setTab} />}
          {tab === "reviews" && <Reviews reviews={reviews} filter={filter} setFilter={setFilter} />}
          {tab === "settings" && <SettingsTab biz={biz} shareUrl={shareUrl} onSaveLink={onSaveLink} />}
        </main>
      </div>
    </div>
  );
}
