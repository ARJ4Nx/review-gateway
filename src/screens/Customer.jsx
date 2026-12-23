import { useEffect, useRef, useState } from "react";
import RatingView from "../ui/RatingView.jsx";
import { addReviewContact, fetchBizBySlug, insertReview, newId } from "../lib/data.js";
import { Loading, Notice } from "./Shell.jsx";

// What a customer sees after tapping the stand: /?biz=<slug>
export default function Customer({ slug }) {
  const [biz, setBiz] = useState(undefined); // undefined = loading, null = not found, false = no connection
  const [attempt, setAttempt] = useState(0);
  const reviewId = useRef(newId()); // made here, so a retry on bad signal can't save the same review twice

  useEffect(() => {
    let live = true;
    setBiz(undefined);
    fetchBizBySlug(slug).then((b) => live && setBiz(b), () => live && setBiz(false));
    return () => { live = false; };
  }, [slug, attempt]);

  useEffect(() => {
    if (biz) document.title = biz.name;
  }, [biz]);

  if (biz === undefined) return <Loading />;
  if (biz === null) {
    return <Notice title="We couldn't find that business"><p>Check the link, or ask at the counter.</p></Notice>;
  }
  if (biz === false) {
    return (
      <Notice title="This page didn't load">
        <p>Check your signal and try again.</p>
        <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </Notice>
    );
  }
  return (
    <div className="full">
      <RatingView
        name={biz.name}
        googleLink={/^https?:\/\//i.test(biz.google_review_link || "") ? biz.google_review_link : ""}
        onSubmit={(rating, message, contact) => insertReview(biz.id, slug, { id: reviewId.current, rating, message, contact })}
        onContact={(contact) => addReviewContact(reviewId.current, contact)}
        legal={<p className="rv__legal"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></p>}
      />
    </div>
  );
}
