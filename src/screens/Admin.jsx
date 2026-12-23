import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { callApi } from "../lib/data.js";
import { TIERS } from "../lib/plans.js";
import { CopyRow } from "../ui/bits.jsx";
import Bookings from "./Bookings.jsx";

const STATUS = {
  waiting: { label: "Waiting", note: "Still on the temporary password" },
  claimed: { label: "Claimed", note: "The owner has taken it over" },
  self: { label: "Signed up", note: "Made their own account on the site" },
};

const shortDate = (iso) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Never";

function Row({ biz, onDeleted, onDetails }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = STATUS[biz.status];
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

  const details = async () => {
    setBusy(true);
    setError("");
    try {
      onDetails(await callApi("admin-new-password", { businessId: biz.id }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="admin__row">
      <div className="admin__top">
        <div>
          <h3>{biz.name} <span className="admin__tag" data-s={biz.status} title={status.note}>{status.label}</span></h3>
          <p>{biz.email || "No login"}</p>
        </div>
        {!confirming && <button type="button" className="btn btn--soft btn--small" aria-label={`Delete ${biz.name}`} onClick={() => setConfirming(true)}>Delete</button>}
      </div>
      <dl>
        <div><dt>Plan</dt><dd>{tier.name}</dd></div>
        <div><dt>Reviews</dt><dd>{biz.reviewCount}</dd></div>
        <div><dt>Made</dt><dd>{shortDate(biz.createdAt)}</dd></div>
        <div><dt>Last login</dt><dd>{shortDate(biz.lastSignIn)}</dd></div>
        <div><dt>Link</dt><dd><a href={biz.link} target="_blank" rel="noreferrer">Open rating page</a></dd></div>
      </dl>
      {biz.status === "waiting" && !confirming && (
        <>
          <button type="button" className="link admin__drop" disabled={busy} aria-label={`New temporary password for ${biz.name}`} onClick={details}>New temporary password</button>
          {error && <p role="alert" className="error">{error}</p>}
        </>
      )}
      {confirming && (
        <div className="admin__confirm">
          <p>
            Delete <b>{biz.name}</b>? This removes the login, the business and all its reviews. You can't undo it.
            {biz.tier !== "free" && <b> They are on a paid plan. Cancel their subscription in Stripe first, or they will keep being charged.</b>}
          </p>
          {error && <p role="alert" className="error">{error}</p>}
          <div>
            <button type="button" className="btn btn--danger btn--small" disabled={busy} onClick={remove}>{busy ? "Deleting" : "Yes, delete it"}</button>
            <button type="button" className="btn btn--soft btn--small" disabled={busy} onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Admin({ onLogout }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [googleLink, setGoogleLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState(null);
  const [list, setList] = useState(null);
  const [listError, setListError] = useState("");
  const maker = useRef(null);
  const card = useRef(null);

  useEffect(() => { if (made) card.current?.scrollIntoView({ block: "center" }); }, [made]);

  // Fills in the form below from a booking
  const useBooking = (b) => {
    setName(b.shop);
    setEmail(b.contact);
    setError("");
    setMade(null);
    maker.current.scrollIntoView({ block: "start" });
  };

  const loadList = useCallback(async () => {
    setListError("");
    try {
      setList((await callApi("admin-list-businesses")).businesses);
    } catch (e) {
      setListError(e.message || "Couldn't load the accounts.");
    }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const create = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim()) return setError("Add the business name, and their email or phone number.");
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

  return (
    <div className="admin mist">
      <main className="admin__in">
        <header><h1>Shop accounts</h1><button type="button" className="btn btn--soft btn--small" onClick={onLogout}><LogOut size={17} /> Log out</button></header>

        <Bookings onUse={useBooking} />

        <section className="admin__card" ref={maker}>
          <h2>Make a new account</h2>
          <form className="form" onSubmit={create}>
            <label className="field"><span>Business name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="The Corner Cafe" />
            </label>
            <label className="field"><span>Their email or phone number</span>
              <input className="input" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hello@thecornercafe.co.uk or 07700 900123" />
            </label>
            <label className="field"><span>Google review link (you can add this later)</span>
              <input className="input" inputMode="url" value={googleLink} onChange={(e) => setGoogleLink(e.target.value)} placeholder="https://g.page/r/..." />
            </label>
            {error && <p role="alert" className="error">{error}</p>}
            <button type="submit" className="btn btn--wide" disabled={busy}>{busy ? "Creating" : "Create account"}</button>
          </form>
        </section>

        {made && (
          <section ref={card} className="admin__card admin__made" role="status">
            <h2>{made.name} is ready</h2>
            <CopyRow label="They log in with" value={made.email} />
            <CopyRow label="Temporary password" value={made.password} />
            <CopyRow label="Customer link (for the stand)" value={made.link} />
            <p>Write the temporary password down, because it isn't shown again. They choose their own when they first log in. If the shop says no, delete the account below.</p>
          </section>
        )}

        <h2 className="admin__h">All accounts{list ? ` (${list.length})` : ""}</h2>
        {listError && <p role="alert" className="error">{listError} <button type="button" onClick={loadList} className="link">Try again</button></p>}
        {!list && !listError && <p>Loading</p>}
        {list && !list.length && <p>No accounts yet. Make your first one above.</p>}
        <ul>
          {list?.map((b) => (
            <Row
              key={b.id}
              biz={b}
              onDetails={setMade}
              onDeleted={(gone) => {
                setList((all) => all.filter((x) => x.id !== gone.id));
                setMade((m) => (m?.slug === gone.slug ? null : m));
              }}
            />
          ))}
        </ul>
      </main>
    </div>
  );
}
