import { useCallback, useEffect, useState } from "react";
import DashboardView from "../ui/DashboardView.jsx";
import { fetchBizBySlug, fetchReviews, updateGoogleLink } from "../lib/data.js";
import { Loading, Notice } from "./Shell.jsx";

export default function Dashboard({ slug, onLogout }) {
  const [biz, setBiz] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const b = await fetchBizBySlug(slug);
      if (!b) throw new Error("Business not found");
      const r = await fetchReviews(b.id);
      setReviews(r);
      setBiz(b);
      setFailed(false);
    } catch (e) {
      console.error("Dashboard did not load:", e.message);
      setFailed(true);
    }
  }, [slug]);

  useEffect(() => {
    refresh();
    // Coming back to the tab shows any new reviews
    const onShow = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh]);

  if (!biz && failed) {
    return (
      <Notice title="Your dashboard didn't load">
        <p>Check your connection and try again.</p>
        <button type="button" className="btn" onClick={refresh}>Try again</button>
      </Notice>
    );
  }
  if (!biz) return <Loading />;
  const baseUrl = window.location.href.split("?")[0].split("#")[0];
  return (
    <div className="full">
      <DashboardView
        biz={biz}
        reviews={reviews}
        shareUrl={`${baseUrl}?biz=${biz.slug}`}
        onSaveLink={async (link) => { await updateGoogleLink(biz.id, link); setBiz((b) => ({ ...b, google_review_link: link })); }}
        onLogout={onLogout}
      />
    </div>
  );
}
