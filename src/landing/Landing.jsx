import { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import "./landing.css";
import { TIERS } from "../lib/plans.js";
import { Mark } from "../ui/bits.jsx";
import PhoneScreen from "./PhoneScreen.jsx";
import whiteFace from "./stand-white.webp";
import blackFace from "./stand-black.webp";
import { createStage } from "./scene.js";

const WORDS = ["", "Bad", "Not great", "OK", "Good", "Excellent"];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const QUESTIONS = [
  ["Do my customers need an app?", "No. The page opens in their normal browser. They don't make an account or give their name."],
  ["Which phones can tap the stand?", "iPhone XS, XR and newer, and most Android phones with NFC switched on. For anyone else, you get a link to the same page that you can text or email."],
  ["What happens when someone gives a low rating?", "At 3 stars or below we ask what went wrong, and the answer goes to your dashboard. They can still post a review anywhere they like."],
  ["What happens at 4 or 5 stars?", "The rating is saved and they see a button to your Google review page. They choose whether to press it."],
  ["Can I cancel?", "Yes, from Settings in your dashboard. Your plan runs to the end of the month you've paid for, then goes back to Free."],
];

const shopFromLink = () => (new URLSearchParams(window.location.search).get("shop") || "").slice(0, 28);
const hasWebGL = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };

function Pricing({ goSignup, onChange }) {
  const [pos, setPos] = useState(38);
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
          <button type="button" className="btn btn--wide" onClick={goSignup}>Start with 30 free</button>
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

export default function Landing({ goSignup, goLogin }) {
  const [shop, setShop] = useState(shopFromLink);
  const [stand, setStand] = useState("white");
  const [view, setView] = useState("lock");
  const [banner, setBanner] = useState(false);
  const [rated, setRated] = useState(0);
  const [mine, setMine] = useState(null);
  const [round, setRound] = useState(0);
  const [flat, setFlat] = useState(() => !hasWebGL());
  const [under, setUnder] = useState(false);

  const canvas = useRef(null), phone = useRef(null), stage = useRef(null);
  const hero = useRef(null), tap = useRef(null), rate = useRef(null), priv = useRef(null), end = useRef(null), price = useRef(null);
  const live = useRef({ shop: "", rated: 0, amount: 5, count: 100, mine: null });
  live.current.shop = shop.trim();
  live.current.rated = rated;
  live.current.mine = mine;
  live.current.stand = stand;

  useEffect(() => {
    document.title = "Review Gateway";
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let map = [], fades = [], H = 1, pricesEnd = 0, privTop = 0, drainAt = 0;
    const measure = () => {
      if (!end.current || !price.current) return; // the page has just been closed
      H = window.innerHeight;
      const y = window.scrollY;
      const box = (r) => { const b = r.current.getBoundingClientRect(); return { top: b.top + y, bottom: b.bottom + y, h: b.height }; };
      const t = box(tap), r = box(rate), p = box(priv), $ = box(price), e = box(end);
      const tapRun = t.h - H;
      privTop = p.top;
      pricesEnd = $.bottom - H * 0.6;
      drainAt = p.bottom - H;
      fades = [[tap, t.bottom], [rate, r.bottom], [priv, p.bottom - H * 0.2]];
      map = [
        [0, 0], [t.top, 1], [t.top + tapRun * 0.42, 2], [t.top + tapRun * 0.66, 2.02], [r.top - H * 0.1, 3], [r.bottom - H * 1.08, 3.001],
        [p.top - H * 0.4, 4], [drainAt, 4.001], [drainAt + H * 0.9, 5], [Math.max($.top + 1, e.top - H * 0.85), 5.001], [e.top, 6],
      ];
    };
    let shown = "", bannerOn = false, tapped = false, isUnder = false, wasBack = false;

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
      return { s, line, word };
    };

    const onScreen = (matrix, s) => {
      const el = phone.current;
      if (!el) return;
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
      for (const [r, bottom] of fades) r.current?.style.setProperty("--fade", clamp((bottom - H * 0.98 - y) / (H * 0.2) + 1).toFixed(3));
      const list = el.querySelector(".db__main");
      if (list) {
        const run = clamp((y - privTop - H * 0.35) / Math.max(1, drainAt - privTop - H * 0.7));
        list.scrollTop = run * run * (3 - 2 * run) * Math.min(760, list.scrollHeight - list.clientHeight);
      }
    };

    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(document.documentElement);
    window.addEventListener("resize", measure);
    let stop = () => {};
    if (flat) {
      let on = true;
      const tick = () => {
        if (!on) return;
        const { s } = frame();
        const W = window.innerWidth, tall = W / H < 0.85;
        const k = (H * (tall ? 0.62 : 0.8)) / 844;
        const x = tall ? 0.5 : s < 3.5 ? 0.72 : 0.28;
        onScreen(s > 0.8 && s < 4.4 ? `matrix(${k},0,0,${k},${W * x - 195 * k},${H * (tall ? 0.36 : 0.12)})` : null, s);
        requestAnimationFrame(tick);
      };
      tick();
      stop = () => { on = false; };
    } else {
      // Waits a moment, so leaving the page straight away never starts the 3D at all
      const wait = setTimeout(() => {
        if (!canvas.current) return;
        try {
          stage.current = createStage(canvas.current, { calm, frame, onScreen });
        } catch (e) {
          console.warn("3D could not start, showing the simple version:", e.message);
          setFlat(true);
          return;
        }
        stage.current.setStand(live.current.stand);
      }, 30);
      stop = () => { clearTimeout(wait); stage.current?.destroy(); stage.current = null; };
    }
    return () => { stop(); watch.disconnect(); window.removeEventListener("resize", measure); };
  }, [flat]);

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

  return (
    <div className="site" data-flat={flat || undefined} data-under={under || undefined}>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div ref={phone} className="phone" role="group" aria-label="Example phone you can use">
        <PhoneScreen
          shop={shop}
          view={view}
          banner={banner}
          mine={mine}
          round={round}
          onRate={(n) => { setRated(n); stage.current?.stars?.(n); }}
          onDone={(rating, message) => setMine({ rating, message, created_at: new Date().toISOString() })}
        />
      </div>

      <header className="nav glass">
        <a className="nav__home" href="./" onClick={go(hero)}><Mark size={24} /><span>Review Gateway</span></a>
        <nav aria-label="Main">
          <a href="#tap" onClick={go(tap)}>How it works</a>
          <a href="#pricing" onClick={go(price)}>Pricing</a>
          <a href="#questions">Questions</a>
        </nav>
        <button type="button" className="nav__in" onClick={goLogin}>Log in</button>
        <button type="button" className="btn btn--small" onClick={goSignup}>Start free</button>
      </header>

      <main>
        <section className="hero" ref={hero}>
          {flat && <img className="flat" src={stand === "white" ? whiteFace : blackFace} alt="The Review Us On Google stand" />}
          <div className="hero__copy">
            <h1>Catch problems before they go public</h1>
            <p>Customers tap the stand on your counter and rate their visit. If something went wrong, they can tell you privately.</p>
            <div className="hero__go">
              <button type="button" className="btn" onClick={goSignup}>Start free</button>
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
              <h2>{rated ? (rated <= 3 ? mine ? "Sent to the owner" : "Now say what went wrong" : "Nice. That's all it takes") : "Go on, rate it"}</h2>
              <p>
                {rated
                  ? rated <= 3
                    ? mine ? "Keep scrolling to see where your message went." : "Press Continue and type a message. Then scroll down to see who gets it."
                    : "Press Continue. Happy customers get a button to your Google page, and it's up to them if they press it."
                  : "The phone works. This is the page your customers get, so pick a star."}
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

        <div ref={price}><Pricing goSignup={goSignup} onChange={priceChange} /></div>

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
          <button type="button" className="btn" onClick={goSignup}>Start free</button>
          <footer className="foot glass">
            <p><Mark size={22} />Review Gateway</p>
            <nav aria-label="Footer">
              <button type="button" onClick={goLogin}>Log in</button>
              <a href="?page=terms">Terms</a>
              <a href="?page=privacy">Privacy</a>
            </nav>
            <small>Google is a trademark of Google LLC. Review Gateway is not part of Google or endorsed by it.</small>
          </footer>
        </section>
      </main>
    </div>
  );
}
