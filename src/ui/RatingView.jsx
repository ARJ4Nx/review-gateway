// The screen a customer sees after tapping the stand.
// The live page and the phone on the website both use this exact file, so they always match.
import { useRef, useState } from "react";
import { Check } from "lucide-react";
import "./rating.css";
import { StarIcon } from "./bits.jsx";

const WORDS = ["", "Bad", "Not great", "It was OK", "Good", "Excellent"];

export default function RatingView({ name, googleLink, onSubmit, onRate, onDone, onGoogle, legal }) {
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [stage, setStage] = useState("rate"); // rate | feedback | thanks-bad | thanks-good
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [ripple, setRipple] = useState(0);
  const busy = useRef(false);
  const dragging = useRef(false);

  const pick = (n) => {
    if (n === rating) return;
    setRating(n);
    setRipple((r) => r + 1);
    onRate?.(n);
  };

  // Lets people slide a finger along the stars as well as tapping one
  const slide = (e) => {
    if (!dragging.current) return;
    const star = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-star]");
    if (star && e.currentTarget.contains(star)) pick(Number(star.dataset.star));
  };

  const send = async (text) => {
    if (busy.current) return; // a double tap must not save two reviews
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await onSubmit(rating, text);
      setStage(rating >= 4 ? "thanks-good" : "thanks-bad");
      onDone?.(rating, text);
    } catch {
      setError("That didn't send. Check your signal and try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="rv mist" data-stage={stage}>
      <div className="rv__water" aria-hidden="true">
        {ripple > 0 && <span key={ripple} style={{ "--x": rating }}><i /><i /><i /></span>}
      </div>
      <div className="rv__in">
        {stage === "rate" && (
          <>
            <header className="rv__head">
              <h1>{name}</h1>
              <p>How was your experience?</p>
            </header>
            <div className="rv__rate">
              <div
                className="rv__stars"
                role="group"
                aria-label="Your rating"
                onPointerDown={(e) => { dragging.current = true; e.target.releasePointerCapture?.(e.pointerId); }}
                onPointerMove={slide}
                onPointerUp={() => { dragging.current = false; }}
                onPointerCancel={() => { dragging.current = false; }}
                onPointerLeave={() => { dragging.current = false; }}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    data-star={n}
                    data-on={rating >= n || undefined}
                    style={{ "--n": n }}
                    aria-pressed={rating === n}
                    aria-label={`${n} star${n > 1 ? "s" : ""}, ${WORDS[n]}`}
                    onClick={() => pick(n)}
                  >
                    <StarIcon size={46} />
                  </button>
                ))}
              </div>
              <p className="rv__word" aria-live="polite">{WORDS[rating] || "Tap a star"}</p>
            </div>
            <div className="rv__foot">
              {error && <p className="error" role="alert">{error}</p>}
              <button
                type="button"
                className="btn btn--wide"
                disabled={!rating || saving}
                onClick={() => (rating >= 4 ? send("") : setStage("feedback"))}
              >
                {saving ? <><span className="spin" /> Sending</> : "Continue"}
              </button>
            </div>
          </>
        )}

        {stage === "feedback" && (
          <>
            <header className="rv__head rv__head--left">
              <h1>Sorry to hear that</h1>
              <p>Tell {name} what they could do better. It goes straight to the owner.</p>
            </header>
            <div className="rv__form">
              <textarea
                className="input"
                rows={5}
                aria-label="What happened?"
                placeholder="What happened?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <button type="button" className="link rv__back" onClick={() => setStage("rate")}>Change my rating</button>
            </div>
            <div className="rv__foot">
              {error && <p className="error" role="alert">{error}</p>}
              <button type="button" className="btn btn--wide" disabled={saving} onClick={() => send(message)}>
                {saving ? <><span className="spin" /> Sending</> : "Send feedback"}
              </button>
            </div>
          </>
        )}

        {stage === "thanks-bad" && (
          <div className="rv__sent" role="status">
            <div className="rv__edge">
              <div className="rv__card">
                <span className="rv__tick"><Check size={28} strokeWidth={2.6} /></span>
                <h1>Thank you</h1>
                <p>They'll use it to improve.</p>
                <dl>
                  <div><dt>Sent to</dt><dd>{name}</dd></div>
                  <div><dt>Your rating</dt><dd>{rating} out of 5</dd></div>
                  <div><dt>Who sees it</dt><dd>Only the business</dd></div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {stage === "thanks-good" && (
          <div className="rv__sent" role="status">
            <div className="rv__edge">
              <div className="rv__card">
                <span className="rv__tick"><Check size={28} strokeWidth={2.6} /></span>
                <h1>Thanks so much</h1>
                {googleLink || onGoogle ? (
                  <>
                    <p>Mind sharing that on Google? It really helps {name}.</p>
                    {onGoogle ? (
                      <button type="button" className="btn btn--wide" onClick={onGoogle}>Leave a Google review</button>
                    ) : (
                      <a className="btn btn--wide" href={googleLink} target="_blank" rel="noreferrer">Leave a Google review</a>
                    )}
                  </>
                ) : (
                  <p>{name} will see your rating.</p>
                )}
              </div>
            </div>
          </div>
        )}
        {legal}
      </div>
    </div>
  );
}
