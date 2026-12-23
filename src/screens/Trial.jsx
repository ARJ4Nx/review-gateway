// "Book a free trial": one question at a time, then a confirmation the shop can come back to and cancel.
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import "./trial.css";
import { Panel } from "./Shell.jsx";
import Offer from "../ui/Offer.jsx";
import { STAND_PRICE, fetchOffer } from "../lib/offer.js";

const STEPS = ["shop", "where", "when", "name", "contact"];
const FEW = 6; // days shown before "More days"
const HOME_AREA = /^ME[12457]\d[A-Z]{2}$/; // anywhere else sends a request. Same areas as api/_lib/slots.js
const plain = (postcode) => postcode.toUpperCase().replace(/[^A-Z0-9]/g, "");
const UK = { timeZone: "Europe/London" };
const weekday = (iso) => new Date(iso).toLocaleDateString("en-GB", { ...UK, weekday: "short" });
const dayMonth = (iso) => new Date(iso).toLocaleDateString("en-GB", { ...UK, day: "numeric", month: "short" });
const timeName = (iso) => new Date(iso).toLocaleTimeString("en-GB", { ...UK, hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "").replace(" ", "");
const fullDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { ...UK, weekday: "long", day: "numeric", month: "long" });

async function call(query, body) {
  let res;
  try {
    res = await fetch(`/api/trial${query}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch {
    throw new Error("Couldn't connect. Check your signal and try again.");
  }
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(reply.error || "Something went wrong. Please try again."), { status: res.status });
  return reply;
}

function Booked({ booking, onChange }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      onChange((await call("", { action: "cancel", id: booking.id })).booking);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const asked = booking.status === "requested";
  if (booking.status === "cancelled" || booking.status === "declined") {
    const no = booking.status === "declined";
    return (
      <Panel title={no ? "Sorry, we can't make this one" : "Your visit is cancelled"}>
        <p className="form__lead">{no ? "We couldn't get to you at that time. You can ask for another." : "Changed your mind? You can book another time whenever you like."}</p>
        <a className="btn btn--wide trial__gap" href="/trial">Book another time</a>
      </Panel>
    );
  }
  return (
    <Panel title={booking.past ? "This visit has passed" : asked ? "Request sent" : "You're booked"}>
      {!booking.past && <span className="trial__tick"><Check size={26} strokeWidth={2.6} /></span>}
      <dl className="trial__facts">
        <div><dt>Day</dt><dd>{fullDay(booking.at)}</dd></div>
        <div><dt>Time</dt><dd>{timeName(booking.at)}</dd></div>
        <div><dt>Shop</dt><dd>{booking.shop}</dd></div>
        <div><dt>Address</dt><dd>{booking.where}</dd></div>
      </dl>
      {!booking.past && (
        <>
          <p className="form__lead">{asked ? "You're outside our usual area, so this isn't booked yet. We'll contact you to say if we can make it." : "We'll bring your stand and set it up with you. It takes about 5 minutes."}</p>
          <p className="form__lead">The stand is on loan while you try it. Pick a plan and you keep it. If not, we'll collect it after your 30 free reviews.</p>
          {!asked && <a className="btn btn--wide trial__gap" href={`/api/trial?calendar=${booking.id}`}><CalendarPlus size={18} /> Add to my calendar</a>}
          {error && <p className="error" role="alert">{error}</p>}
          {asking ? (
            <div className="trial__sure">
              <p>Cancel this {asked ? "request" : "visit"}?</p>
              <button type="button" className="btn btn--danger btn--small" disabled={busy} onClick={cancel}>{busy ? "Cancelling" : "Yes, cancel"}</button>
              <button type="button" className="btn btn--soft btn--small" disabled={busy} onClick={() => setAsking(false)}>Keep it</button>
            </div>
          ) : (
            <p className="form__swap"><button type="button" className="link" onClick={() => setAsking(true)}>{asked ? "Cancel my request" : "Can't make it? Cancel"}</button></p>
          )}
          <p className="form__small">Save this page to see or cancel your booking later.</p>
        </>
      )}
    </Panel>
  );
}

export default function Trial() {
  const [form, setForm] = useState({ shop: "", address: "", postcode: "", at: "", name: "", contact: "", website: "", agree: false });
  const [offer, setOffer] = useState(null);
  const [step, setStep] = useState(0);
  const [days, setDays] = useState(null);
  const [day, setDay] = useState("");
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bookingId] = useState(() => new URLSearchParams(window.location.search).get("b"));
  const [booking, setBooking] = useState(null);
  const box = useRef(null);
  const timesBox = useRef(null);
  const at = STEPS[step];

  const loadDays = useCallback(async () => {
    setError("");
    try {
      setDays((await call("")).days);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    if (!bookingId) loadDays();
    else call(`?id=${encodeURIComponent(bookingId)}`).then((r) => setBooking(r.booking), (e) => setError(e.message));
  }, [bookingId, loadDays]);

  useEffect(() => { if (!bookingId) fetchOffer().then(setOffer, () => {}); }, [bookingId]);

  // On a small phone the times can be below the screen, so bring them up when a day is picked
  useEffect(() => { if (day) timesBox.current?.scrollIntoView({ block: "center" }); }, [day]);

  useEffect(() => { if (step > 0) box.current?.focus({ preventScroll: true }); }, [step]);

  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setError(""); };
  const go = (to) => { setError(""); setStep(to); window.scrollTo(0, 0); };

  const next = async (e) => {
    e.preventDefault();
    if (busy) return;
    const need = { shop: "Add your shop's name.", name: "Add your name.", contact: "Add a phone number or email." }[at];
    if (need && !form[at].trim()) return setError(need);
    if (at === "where") {
      if (!form.address.trim()) return setError("Add your shop's address.");
      if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(plain(form.postcode))) return setError("That postcode doesn't look right.");
    }
    if (at === "when" && !form.at) return setError("Pick a day and time.");
    if (at === "contact" && !form.agree) return setError("Tick the box about the stand first.");
    if (step < STEPS.length - 1) return go(step + 1);

    setBusy(true);
    setError("");
    try {
      const { booking: made } = await call("", form);
      window.history.replaceState(null, "", `/trial?b=${made.id}`); // so a refresh still shows the booking
      setBooking(made);
      window.scrollTo(0, 0);
    } catch (err) {
      if (/time has gone/.test(err.message)) {
        setForm((f) => ({ ...f, at: "" }));
        await loadDays();
        setStep(STEPS.indexOf("when"));
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (booking) return <Booked booking={booking} onChange={setBooking} />;
  if (bookingId) {
    return (
      <Panel title={error ? "We couldn't open that booking" : "Loading your booking"}>
        {error ? <><p className="form__lead">{error}</p><a className="btn btn--wide trial__gap" href="/trial">Book a free trial</a></> : <p className="form__lead"><span className="spin" /></p>}
      </Panel>
    );
  }

  const outside = !HOME_AREA.test(plain(form.postcode));
  const times = days?.find((d) => d.date === day)?.times || [];
  const title = { shop: "Try it free in your shop", where: "Where's your shop?", when: "When suits you?", name: "What's your name?", contact: "How can we reach you?" }[at];

  return (
    <Panel title={title}>
      <p className="trial__steps"><span className="sr">Step {step + 1} of {STEPS.length}</span>{STEPS.map((s, i) => <i key={s} data-on={i <= step || undefined} />)}</p>
      <form className="form" onSubmit={next} noValidate key={at}>
        {at === "shop" && (
          <>
            <ul className="trial__get">
              <li><Check size={18} strokeWidth={2.6} />A stand set up with your shop's name</li>
              <li><Check size={18} strokeWidth={2.6} />30 reviews free, no card details needed</li>
              <li><Check size={18} strokeWidth={2.6} />We bring it to you, and it takes 5 minutes</li>
              <li><Check size={18} strokeWidth={2.6} />{offer && !offer.open ? `The stand is free to try, and ${STAND_PRICE} to keep if you pick a plan` : "The stand is free to try, and yours to keep if you pick a plan"}</li>
            </ul>
            <Offer offer={offer} />
            <label className="field"><span>Your shop's name</span>
              <input ref={box} className="input" name="organization" autoComplete="organization" maxLength={80} enterKeyHint="next" value={form.shop} onChange={set("shop")} />
            </label>
          </>
        )}
        {at === "where" && (
          <>
            <p className="trial__note">We visit Rochester, Strood, Chatham and Gillingham. Somewhere else? You can still ask.</p>
            <label className="field"><span>Address</span>
              <input ref={box} className="input" name="street-address" autoComplete="address-line1" maxLength={200} enterKeyHint="next" placeholder="12 High Street" value={form.address} onChange={set("address")} />
            </label>
            <label className="field"><span>Postcode</span>
              <input className="input" name="postal-code" autoComplete="postal-code" autoCapitalize="characters" maxLength={9} enterKeyHint="next" placeholder="ME1 1AA" value={form.postcode} onChange={set("postcode")} />
            </label>
          </>
        )}
        {at === "when" && (
          <>
            {outside && <p className="trial__note">You're outside our usual area. Pick a time you'd like, and we'll tell you if we can make it.</p>}
            {!days && !error && <p className="trial__note"><span className="spin" /> Finding free times</p>}
            {!days && error && <button type="button" className="btn btn--soft" onClick={loadDays}>Try again</button>}
            {days && !days.length && <p className="trial__note">No free times right now. Please check back in a few days.</p>}
            {days?.length > 0 && (
              <div className="trial__days" role="group" aria-label="Day">
                {(more ? days : days.slice(0, FEW)).map((d) => (
                  <button key={d.date} type="button" aria-pressed={day === d.date} onClick={() => { setDay(d.date); setForm({ ...form, at: "" }); setError(""); }}><small>{weekday(d.times[0])}</small> {dayMonth(d.times[0])}</button>
                ))}
              </div>
            )}
            {days?.length > FEW && !more && <button type="button" className="link trial__more" onClick={() => setMore(true)}>More days</button>}
            {times.length > 0 && (
              <div ref={timesBox} className="trial__times" role="group" aria-label={`Time on ${fullDay(times[0])}`}>
                {times.map((t) => <button key={t} type="button" aria-pressed={form.at === t} onClick={() => { setForm({ ...form, at: t }); setError(""); }}>{timeName(t)}</button>)}
              </div>
            )}
          </>
        )}
        {at === "name" && (
          <label className="field"><span>First and last name</span>
            <input ref={box} className="input" name="name" autoComplete="name" autoCapitalize="words" maxLength={80} enterKeyHint="next" value={form.name} onChange={set("name")} />
          </label>
        )}
        {at === "contact" && (
          <>
            <label className="field"><span>Phone number or email</span>
              <input ref={box} className="input" name="contact" autoComplete="tel" autoCapitalize="none" spellCheck={false} maxLength={254} enterKeyHint="done" value={form.contact} onChange={set("contact")} />
            </label>
            <p className="trial__note">{outside ? "You'd like" : "Your visit"}: <b>{fullDay(form.at)}, {timeName(form.at)}</b></p>
            <label className="form__check trial__agree"><input type="checkbox" name="agree" checked={form.agree} onChange={(e) => { setForm({ ...form, agree: e.target.checked }); setError(""); }} /><span>I understand the stand is on loan. If I don't pick a paid plan after my 30 free reviews, I'll give it back.</span></label>
          </>
        )}
        <label className="trial__trap" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={set("website")} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={busy || (at === "when" && !days?.length)}>{busy ? <><span className="spin" /> {outside ? "Sending" : "Booking"}</> : at === "contact" ? (outside ? "Send my request" : "Book my visit") : "Next"}</button>
        {step > 0 && <button type="button" className="link trial__back" onClick={() => go(step - 1)}>Back</button>}
        {at === "contact" && <p className="form__small">We only use your details to arrange this visit. Read the <a href="/terms#stand" target="_blank">stand rules</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</p>}
      </form>
    </Panel>
  );
}
