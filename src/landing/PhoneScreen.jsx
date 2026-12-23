// What shows on the phone. The rating page and the dashboard are the real ones customers and owners use.
import { useMemo, useState } from "react";
import { BatteryFull, Nfc, Signal, Wifi } from "lucide-react";
import RatingView from "../ui/RatingView.jsx";
import DashboardView from "../ui/DashboardView.jsx";
import { slugify } from "../lib/data.js";

const ago = (days, hours) => new Date(Date.now() - days * 86400000 - hours * 3600000).toISOString();
const EXAMPLES = [
  [5, "", 0.1, 1], [2, "Waited 25 minutes and nobody told us why.", 0.2, 2], [4, "", 1, 1], [5, "", 1, 3], [5, "", 2, 0], [3, "Nice staff but the table was sticky.", 2, 4],
  [5, "", 3, 2], [4, "", 3, 6], [5, "", 5, 1], [5, "", 5, 3], [4, "", 6, 2], [1, "Card machine was down and I had no cash on me.", 7, 1], [5, "", 8, 2], [5, "", 9, 5], [4, "", 11, 2], [5, "", 12, 1],
].map(([rating, message, d, h], i) => ({ id: `e${i}`, rating, message, created_at: ago(d, h) }));

const host = typeof window === "undefined" ? "" : window.location.host.replace(/^(localhost|127).*/, "review-gateway.vercel.app");

export default function PhoneScreen({ shop, view, banner, mine, onRate, onDone, round }) {
  const [now] = useState(() => new Date());
  const clock = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const name = shop.trim() || "Your shop";
  const slug = slugify(name) || "your-shop";
  const link = `https://${host}/?biz=${slug}`;
  const reviews = useMemo(() => (mine ? [{ id: "mine", ...mine }, ...EXAMPLES] : EXAMPLES), [mine]);
  const biz = { id: "example", name, slug, tier: "free", reviews_total: Math.min(29, reviews.length), google_review_link: "" };

  return (
    <div className="ph" data-view={view}>
      <div className="ph__lock" aria-hidden={view !== "lock"}>
        <p className="ph__date">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className="ph__time">{clock}</p>
        <div className="ph__banner glass" data-on={banner || undefined}>
          <span><Nfc size={24} /></span>
          <p><b>Website NFC tag</b>Open "{host}" in Safari</p>
        </div>
      </div>

      <div className="ph__page" data-on={view === "rate" || undefined} inert={view === "rate" ? undefined : ""}>
        <RatingView key={round} name={name} onRate={onRate} onDone={onDone} onGoogle={() => {}} onSubmit={() => new Promise((r) => setTimeout(r, 700))} />
        <p className="ph__url"><span>{host}</span></p>
      </div>

      <div className="ph__page" data-on={view === "dash" || undefined} inert={view === "dash" ? undefined : ""}>
        <DashboardView biz={biz} reviews={reviews} shareUrl={link} onSaveLink={async () => {}} onLogout={() => {}} />
      </div>

      <div className="ph__status" aria-hidden="true"><b>{view === "lock" ? "" : clock}</b><i /><span><Signal size={16} strokeWidth={2.6} /><Wifi size={16} strokeWidth={2.6} /><BatteryFull size={22} /></span></div>
      <div className="ph__home" aria-hidden="true" />
    </div>
  );
}
