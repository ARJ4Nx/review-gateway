import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import "./landing.css";
import { SUPPORT_EMAIL, TIERS } from "../lib/plans.js";
import { Mark } from "../ui/bits.jsx";
import LegalLinks from "../ui/LegalLinks.jsx";
import Offer from "../ui/Offer.jsx";
import { fetchOffer } from "../lib/offer.js";
import PhoneScreen from "./PhoneScreen.jsx";
import whiteFace from "./stand-white.webp";
import blackFace from "./stand-black.webp";
import { createStage } from "./scene.js";

const Screen = memo(PhoneScreen); // only redrawn when something on the phone changes
const WORDS = ["", "Bad", "Not great", "OK", "Good", "Excellent"];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const QUESTIONS = [
  ["Do my customers need an app?", "No. The page opens in their normal browser. They don't make an account, and giving their name is optional."],
  ["Who sets it up?", "We do. Book a free trial, and we'll bring your stand and set it up with you in about 5 minutes. We visit shops in Rochester, Strood, Chatham and Gillingham. If you're somewhere else, you can still ask."],
  ["Do I keep the stand?", "It's on loan while you use your 30 free reviews. Pick a paid plan and it's yours to keep, free for the first 100 shops. If you don't want one, we collect it and you pay nothing."],
  ["What happens after 30 free reviews?", "Your page keeps working and new reviews are still saved. Pick a paid plan to see the new ones. The first 30 stay in your dashboard either way."],
  ["Which phones can tap the stand?", "iPhone XS, XR and newer, and most Android phones with NFC switched on. For anyone else, you get a link to the same page that you can text or email."],
  ["What happens when someone gives a low rating?", "At 3 stars or below we ask what went wrong, and the answer goes to your dashboard. They can still post a review anywhere they like."],
  ["What happens at 4 or 5 stars?", "The rating is saved and they see a button to your Google review page. They choose whether to press it."],
  ["Can I cancel?", "Yes, from Settings in your dashboard. Your plan runs to the end of the month you've paid for, then goes back to Free."],
];

const shopFromLink = () => (new URLSearchParams(window.location.search).get("shop") || "").slice(0, 28);
const hasWebGL = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // only a test, so give it back
    return Boolean(gl);
  } catch { return false; }
};

function Pricing({ goTrial, onChange }) {
  const [pos, setPos] = useState(38);
  const [offer, setOffer] = useState(null);
  useEffect(() => { fetchOffer().then(setOffer, () => {}); }, []);
  // The slider moves slowly at small numbers and faster at big ones
  const count = Math.max(10, Math.round((1000 * (pos / 100) ** 1.8) / 10) * 10);
  const id = count <= 100 ? "starter" : count <= 300 ? "growth" : "pro";
  const plan = TIERS[id];
  useEffect(() => { onChange(count, plan.amount); }, [count, plan.amount, onChange]);
  return (
    <section className="price" id="pricing">
      <div className="price__panel glass">
        <div className="price__pick">
          <h2>Pay by how busy you are</h2>
          <label htmlFor="count">How many people will rate you in a month?</label>
          <output htmlFor="count">{count.toLocaleString("en-GB")}</output>
          <input id="count" type="range" min="0" max="100" value={pos} style={{ "--p": `${pos}%` }} aria-valuetext={`${count} reviews a month, ${plan.name} plan, £${plan.amount} a month`} onChange={(e) => setPos(Number(e.target.value))} />
        </div>
        <div className="price__out">
          <p className="price__plan">{plan.name}</p>
          <p className="price__sum" key={id}>£{plan.amount}<span>a month</span></p>
          <p className="price__note">Up to {plan.limit.toLocaleString("en-GB")} reviews a month.</p>
          <button type="button" className="btn btn--wide" onClick={goTrial}>Start with 30 free</button>
          <Offer offer={offer} />
        </div>
        <ul className="price__all">
          {Object.entries(TIERS).map(([k, t]) => (
            <li key={k} data-on={k === id || undefined}><b>{t.name}</b><span>{t.price.replace("/mo", " a month")}</span><span>{k === "free" ? "30 reviews in total" : `${t.limit.toLocaleString("en-GB")} reviews a month`}</span></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Landing({ goLogin, goTrial }) {
  const [shop, setShop] = useState(shopFromLink);
  const [stand, setStand] = useState("white");
  const [view, setView] = useState("lock");
  const [banner, setBanner] = useState(false);
  const [rated, setRated] = useState(0);
  const [mine, setMine] = useState(null);
  const [round, setRound] = useState(0);
  const [flat, setFlat] = useState(() => !hasWebGL());
  const [under, setUnder] = useState(false);
  const [redo, setRedo] = useState(0); // goes up when a phone drops the 3D and it has to be built again

  const canvas = useRef(null), phone = useRef(null), stage = useRef(null);
  const hero = useRef(null), tap = useRef(null), rate = useRef(null), priv = useRef(null), end = useRef(null), price = useRef(null);
  const live = useRef({ shop: "", rated: 0, amount: 5, count: 100, mine: null });
  live.current.shop = shop.trim();
  live.current.rated = rated;
  live.current.mine = mine;
  live.current.stand = stand;

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let map = [], fades = [], scrolls = 0, warm = 0, H = 1, pricesEnd = 0, privTop = 0, drainAt = 0, rooms = [306, 306, 306], slots = null;
    // The height you can always see. innerHeight changes as a phone's browser bar slides, and that made things jump.
    const visible = () => tap.current?.querySelector(".step__stick").offsetHeight || window.innerHeight;
    const measure = () => {
      if (!end.current || !price.current) return; // the page has just been closed
      H = visible();
      const y = window.scrollY;
      const box = (r) => { const b = r.current.getBoundingClientRect(); return { top: b.top + y, bottom: b.bottom + y, h: b.height }; };
      const t = box(tap), r = box(rate), p = box(priv), $ = box(price), e = box(end);
      const tapRun = t.h - H;
      // free space for the stand on a phone: under the bar and above the words, under the words, and above the footer
      const nav = document.querySelector(".nav"), upright = window.innerWidth / H < 0.85;
      const navEnd = nav.offsetTop + nav.offsetHeight + 12;
      const from = (el, sec) => el.getBoundingClientRect().top + y - sec.top;
      const [btn, foot] = end.current.querySelectorAll(":scope > .btn, .foot");
      const over = Math.max(0, e.h - H);
      const words = tap.current.querySelector(".step__copy");
      slots = {
        hero: { top: navEnd, bottom: upright ? from(hero.current.querySelector(".hero__copy"), box(hero)) - 26 : H - 24 },
        tap: upright ? { top: words.offsetTop + words.offsetHeight + 18, bottom: H * 0.76 } : { top: navEnd, bottom: H - 40 },
        end: { top: from(btn, e) + btn.offsetHeight - over + 20, bottom: from(foot, e) - over - 8 },
      };
      rooms = [tap, rate, priv].map((r) => { const c = r.current.querySelector(".step__copy"); return c.offsetTop + c.offsetHeight + 28; });
      privTop = p.top;
      pricesEnd = $.bottom - H * 0.6;
      drainAt = p.bottom - H;
      const list = phone.current?.querySelector(".db__main");
      scrolls = list ? Math.min(760, list.scrollHeight - list.clientHeight) : 0;
      fades = [[tap, t.bottom], [rate, r.bottom], [priv, p.bottom - H * 0.2]].map(([sec, b]) => ({ el: sec.current.querySelector(".step__stick"), bottom: b, was: "" }));
      map = [
        [0, 0], [t.top, 1], [t.top + tapRun * 0.42, 2], [t.top + tapRun * 0.66, 2.02], [r.top - H * 0.1, 3], [r.bottom - H * 1.08, 3.001],
        [p.top - H * 0.4, 4], [drainAt, 4.001], [drainAt + H * 0.9, 5], [Math.max($.top + 1, e.top - H * 0.85), 5.001], [e.top, 6],
      ];
    };
    let dry = () => {};
    let shown = "", bannerOn = false, tapped = false, isUnder = false, wasBack = false, listAt = -1;

    const frame = () => {
      const y = window.scrollY;
      let s = 6;
      for (let i = 1; i < map.length; i++) {
        if (y <= map[i][0]) { const [a, sa] = map[i - 1], [b, sb] = map[i]; s = sa + (sb - sa) * clamp((y - a) / Math.max(1, b - a)); break; }
      }
      let line = -0.2;
      if (y > privTop - H * 1.05) line = Math.min(1.25, 1 - (privTop - y) / H);
      if (y > drainAt) line = 1.25 - 1.5 * clamp((y - drainAt) / (H * 0.82));
      const l = live.current;
      const word = s < 0.55 ? l.shop || "Tap" : s > 2.4 && s < 3.4 ? WORDS[l.rated] : s > 4.6 && y < pricesEnd ? `£${l.amount}` : "";
      const room = s < 3 ? rooms[0] + (rooms[1] - rooms[0]) * clamp(s - 2) : rooms[1] + (rooms[2] - rooms[1]) * clamp(s - 3);
      return { s, line, word, room, slots };
    };

    const onScreen = (matrix, s) => {
      const el = phone.current;
      if (!el) return;
      // The phone's pages are first drawn unseen while the stand flies in, so they don't stall the scroll later
      if (el.dataset.warm !== undefined) { warm ||= performance.now(); const done = (performance.now() - warm) / 480; el.querySelector(".db__main").scrollTop = done < 1 ? done * scrolls : 0; if (!matrix && done < 1) return; dry(); }
      el.style.visibility = matrix ? "visible" : "hidden";
      if (matrix) el.style.transform = matrix;

      const next = s < 2.35 ? "lock" : s < 3.5 ? "rate" : "dash";
      if (next !== shown) { shown = next; setView(next); }
      if (s > 1.9 !== bannerOn) { bannerOn = s > 1.9; setBanner(bannerOn); }
      if (s > 1.88 && !tapped) { tapped = true; stage.current?.tap?.(); }
      if (s < 1.6) tapped = false;
      // going back to the start gives the next person a fresh page
      if (s < 1.5 && !wasBack) { wasBack = true; if (live.current.rated) { setRated(0); setMine(null); setRound((n) => n + 1); } }
      if (s > 2) wasBack = false;

      const y = window.scrollY;
      const mid = frame().line;
      if (mid > 0.94 !== isUnder) { isUnder = mid > 0.94; setUnder(isUnder); }
      for (const f of fades) {
        const now = clamp((f.bottom - H * 0.98 - y) / (H * 0.2) + 1).toFixed(3);
        if (now !== f.was) { f.was = now; f.el.style.opacity = now; }
      }
      const list = el.querySelector(".db__main");
      if (list && next === "dash") {
        const run = clamp((y - privTop - H * 0.35) / Math.max(1, drainAt - privTop - H * 0.7));
        const to = Math.round(run * run * (3 - 2 * run) * scrolls);
        if (to !== listAt) { listAt = to; list.scrollTop = to; }
      }
    };

    if (phone.current && !flat) {
      // Draws the phone, the prices and the questions once at 1% strength, before anyone scrolls to them.
      // The browser keeps the phone at the size it is first drawn, so this is the biggest it will ever be.
      const el = phone.current, copies = document.createElement("div");
      el.dataset.warm = "";
      el.style.transform = `translate(0, 60px) scale(${(window.innerHeight * 0.86 / 844).toFixed(3)})`;
      copies.className = "copies";
      copies.inert = true;
      copies.setAttribute("aria-hidden", "true");
      for (const q of [".price__panel", ".faq details", ".end"]) copies.append(document.querySelector(q).cloneNode(true));
      copies.querySelectorAll("[id], [for], [name]").forEach((n) => ["id", "for", "name"].forEach((a) => n.removeAttribute(a)));
      el.parentNode.append(copies);
      dry = () => { delete el.dataset.warm; copies.remove(); };
    }
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(document.documentElement);
    [tap, rate, priv].forEach((r) => watch.observe(r.current.querySelector(".step__copy")));
    window.addEventListener("resize", measure);
    let stop = () => {};
    // The 3D was dropped while the page was in the background. Build it again once it is being looked at.
    let again = null;
    const onLost = () => {
      again = () => {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", again);
        if (redo >= 3) setFlat(true); else setRedo((n) => n + 1);
      };
      document.addEventListener("visibilitychange", again);
      again();
    };
    if (flat) {
      let on = true;
      const tick = () => {
        if (!on) return;
        const { s } = frame();
        const W = window.innerWidth, tall = W / H < 0.85;
        const k = (tall ? Math.min(H * 0.62, H - frame().room - 12) : Math.min(H * 0.8, H - 96)) / 844;
        const x = tall ? 0.5 : s < 3.5 ? 0.72 : 0.28;
        onScreen(s > 0.8 && s < 4.4 ? `matrix(${k},0,0,${k},${W * x - 195 * k},${H - 844 * k - 12})` : null, s);
        requestAnimationFrame(tick);
      };
      tick();
      stop = () => { on = false; };
    } else {
      // Waits a moment, so leaving the page straight away never starts the 3D at all
      const wait = setTimeout(() => {
        if (!canvas.current) return;
        try {
          stage.current = createStage(canvas.current, { calm, frame, onScreen, visible, onLost });
        } catch (e) {
          console.warn("3D could not start, showing the simple version:", e.message);
          setFlat(true);
          return;
        }
        stage.current.setStand(live.current.stand);
      }, 30);
      stop = () => { clearTimeout(wait); stage.current?.destroy(); stage.current = null; };
    }
    return () => { stop(); dry(); if (again) document.removeEventListener("visibilitychange", again); watch.disconnect(); window.removeEventListener("resize", measure); };
  }, [flat, redo]);

  useEffect(() => { stage.current?.setStand?.(stand); }, [stand]);

  const priceChange = useMemo(() => (count, amount) => {
    live.current.amount = amount;
    stage.current?.rain?.(price.current && price.current.getBoundingClientRect().top < window.innerHeight && price.current.getBoundingClientRect().bottom > 0 ? 1 + count / 40 : 0);
    live.current.count = count;
  }, []);
  // It only rains on the water while the prices are on screen
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => stage.current?.rain?.(e.isIntersecting ? 1 + live.current.count / 40 : 0), { threshold: 0.15 });
    io.observe(price.current);
    return () => io.disconnect();
  }, []);

  const go = (ref) => (e) => {
    e?.preventDefault();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: ref.current.getBoundingClientRect().top + window.scrollY + 1, behavior: calm ? "instant" : "smooth" });
  };

  const onRate = useCallback((n) => { setRated(n); stage.current?.stars?.(n); }, []);
  const onDone = useCallback((rating, message, who) => setMine({ rating, message, customer_name: who.name, customer_email: who.email, created_at: new Date().toISOString() }), []);

  return (
    <div className="site" data-flat={flat || undefined} data-under={under || undefined}>
      <canvas key={redo} ref={canvas} className="stage" aria-hidden="true" />
      <div ref={phone} className="phone" role="group" aria-label="Example phone you can use">
        <Screen
          shop={shop}
          view={view}
          banner={banner}
          mine={mine}
          round={round}
          onRate={onRate}
          onDone={onDone}
        />
      </div>

      <header className="nav glass">
        <a className="nav__home" href="/" onClick={go(hero)}><Mark size={24} /><span>Review Gateway</span></a>
        <nav aria-label="Main">
          <a href="#tap" onClick={go(tap)}>How it works</a>
          <a href="#pricing" onClick={go(price)}>Pricing</a>
          <a href="#questions">Questions</a>
        </nav>
        <button type="button" className="nav__in" onClick={goLogin}>Log in</button>
        <button type="button" className="btn btn--small" onClick={goTrial}>Start free</button>
      </header>

      <main>
        <section className="hero" ref={hero}>
          {flat && <img className="flat" src={stand === "white" ? whiteFace : blackFace} alt="The Review Us On Google stand" />}
          <div className="hero__copy">
            <h1>Catch problems before they go public</h1>
            <p>Customers tap the stand on your counter and rate their visit. If something went wrong, they can tell you privately.</p>
            <div className="hero__go">
              <button type="button" className="btn" onClick={goTrial}>Start free</button>
              <button type="button" className="btn glass btn--glass" onClick={go(tap)}>See how it works</button>
            </div>
          </div>
          <div className="hero__side">
            <div className="swatch glass" role="group" aria-label="Stand colour">
              {["white", "black"].map((c) => (
                <button key={c} type="button" aria-pressed={stand === c} onClick={() => setStand(c)}><i data-c={c} />{c === "white" ? "White" : "Black"}</button>
              ))}
              <p>Drag the stand to spin it</p>
            </div>
            <div className="fact glass"><b>30</b><span>reviews free<em>, no card needed</em></span></div>
          </div>
        </section>

        <section className="step step--tap" id="tap" ref={tap}>
          <div className="step__stick">
            <div className="step__copy">
              <h2>One tap opens your page</h2>
              <p>No app needed. Your customer holds their phone to the stand and your rating page comes up.</p>
            </div>
          </div>
        </section>

        <section className="step step--rate" ref={rate}>
          <div className="step__stick">
            <div className="step__copy">
              <h2>{rated ? (rated <= 3 ? mine ? "Sent to the owner" : "Now say what went wrong" : "Nice. That's all it takes") : "Go on, try it"}</h2>
              <p>
                {rated
                  ? rated <= 3
                    ? mine ? "Keep scrolling to see where your message went." : "Press Continue and type a message. Then scroll down to see who gets it."
                    : "Press Continue. Happy customers get a button to your Google page, and it's up to them if they press it."
                  : "The phone works. This is what your customers get. Type a name or press Skip, then pick a star."}
              </p>
              <label className="shop"><span>Put your shop's name on it</span>
                <input className="input" value={shop} maxLength={28} autoComplete="off" placeholder="The Corner Cafe" onChange={(e) => setShop(e.target.value)} />
              </label>
            </div>
          </div>
        </section>

        <section className="step step--private" ref={priv}>
          <div className="step__stick">
            <div className="step__copy">
              <h2>{mine && mine.rating <= 3 ? "There's your message" : "You hear it from them"}</h2>
              <p>Every rating lands in your dashboard. Anything at 3 stars or below goes to the top with what they wrote, and only you can see it.</p>
              <p className="step__small">The reviews on this phone are made up, apart from yours.</p>
            </div>
          </div>
        </section>
        <div className="drain" aria-hidden="true" />

        <div ref={price}><Pricing goTrial={goTrial} onChange={priceChange} /></div>

        <section className="faq" id="questions">
          <h2>Questions</h2>
          <div className="faq__list">
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="glass" name="faq"><summary>{q}<Plus size={22} strokeWidth={1.8} /></summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="end" ref={end}>
          <h2>Put one on your counter</h2>
          <button type="button" className="btn" onClick={goTrial}>Book a free trial</button>
          <footer className="foot glass">
            <p><Mark size={22} />Review Gateway</p>
            <nav aria-label="Footer">
              <button type="button" onClick={goLogin}>Log in</button>
              <a href={`mailto:${SUPPORT_EMAIL}`}>Contact</a>
              <LegalLinks />
            </nav>
            <small>© 2026 Review Gateway. Google is a trademark of Google LLC. Review Gateway is not part of Google or endorsed by it.</small>
          </footer>
        </section>
      </main>
    </div>
  );
}
