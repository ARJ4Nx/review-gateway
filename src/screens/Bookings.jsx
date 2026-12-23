// The visits shops have booked, on the private admin page.
import { useCallback, useEffect, useState } from "react";
import { callApi } from "../lib/data.js";

const when = (iso) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

const TAGS = { requested: "Asking, outside your area", declined: "Declined", cancelled: "Cancelled" };

function Visit({ b, onUse, onChanged }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mail = b.contact.includes("@");
  const where = `${b.address}, ${b.postcode}`;
  const act = async (action) => {
    setBusy(true);
    setError("");
    try {
      onChanged(b.id, (await callApi("admin-bookings", { id: b.id, action })).status);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="admin__row">
      <div className="admin__top">
        <div><h3>{when(b.at)}{TAGS[b.status] && <span className="admin__tag" data-s={b.status === "requested" ? "waiting" : undefined}>{TAGS[b.status]}</span>}</h3><p>{b.shop}</p></div>
        {b.status === "booked" && <button type="button" className="btn btn--small" aria-label={`Create account for ${b.shop}`} onClick={() => onUse(b)}>Create account</button>}
      </div>
      <dl>
        <div><dt>Name</dt><dd>{b.name}</dd></div>
        <div><dt>Contact</dt><dd><a href={`${mail ? "mailto" : "tel"}:${b.contact}`}>{b.contact}</a></dd></div>
        <div><dt>Address</dt><dd><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.shop}, ${where}`)}`} target="_blank" rel="noreferrer">{where}</a></dd></div>
      </dl>
      {b.status === "requested" && (
        <div className="admin__ask">
          <p>They don't get told by this page, so call or email them with your answer.</p>
          {error && <p role="alert" className="error">{error}</p>}
          <button type="button" className="btn btn--small" disabled={busy} aria-label={`Accept ${b.shop}`} onClick={() => act("accept")}>Accept</button>
          <button type="button" className="btn btn--soft btn--small" disabled={busy} aria-label={`Decline ${b.shop}`} onClick={() => act("decline")}>Decline</button>
        </div>
      )}
      {b.status === "booked" && !asking && <button type="button" className="link admin__drop" onClick={() => setAsking(true)}>Cancel visit</button>}
      {asking && b.status === "booked" && (
        <div className="admin__confirm">
          <p>Cancel this visit? The shop isn't told, so call or email them yourself.</p>
          {error && <p role="alert" className="error">{error}</p>}
          <div>
            <button type="button" className="btn btn--danger btn--small" disabled={busy} onClick={() => act("cancel")}>{busy ? "Cancelling" : "Yes, cancel it"}</button>
            <button type="button" className="btn btn--soft btn--small" disabled={busy} onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Bookings({ onUse }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      setData(await callApi("admin-bookings"));
    } catch (e) {
      setError(e.message || "Couldn't load the bookings.");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const now = Date.now() - 3600000;
  const next = data?.bookings.filter((b) => Date.parse(b.at) >= now) || [];
  const old = (data?.bookings.filter((b) => Date.parse(b.at) < now) || []).reverse();
  const row = (b) => <Visit key={b.id} b={b} onUse={onUse} onChanged={(id, status) => setData((d) => ({ ...d, bookings: d.bookings.map((x) => (x.id === id ? { ...x, status } : x)) }))} />;

  return (
    <section className="admin__visits">
      <h2 className="admin__h">Trial visits{data ? ` (${next.filter((b) => b.status === "booked").length})` : ""}</h2>
      {data && !data.emailReady && <p className="admin__warn">Email alerts aren't switched on yet, so check here for new bookings.</p>}
      {error && <p role="alert" className="error">{error} <button type="button" className="link" onClick={load}>Try again</button></p>}
      {data && !next.length && <p className="admin__none">None booked yet. Share <a href="/trial">reviewgateway.co.uk/trial</a> to get some.</p>}
      <ul>{next.map(row)}</ul>
      {old.length > 0 && <details className="admin__old"><summary>Last 2 weeks ({old.length})</summary><ul>{old.map(row)}</ul></details>}
    </section>
  );
}
