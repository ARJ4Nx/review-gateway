import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import { fetchBizByUserId } from "./lib/data.js";
import Customer from "./screens/Customer.jsx";
import { Loading } from "./screens/Shell.jsx";

// Loaded only when needed, so customers who tap a stand get a small, fast page
const Landing = lazy(() => import("./landing/Landing.jsx"));
const Legal = lazy(() => import("./screens/Legal.jsx"));
const Auth = lazy(() => import("./screens/Auth.jsx"));
const Claim = lazy(() => import("./screens/Claim.jsx"));
const Admin = lazy(() => import("./screens/Admin.jsx"));
const Dashboard = lazy(() => import("./screens/Dashboard.jsx"));

const params = new URLSearchParams(window.location.search);
const PAGE = params.get("page");
const BIZ = params.get("biz");
const LEGAL = PAGE === "terms" || PAGE === "privacy";

export default function App() {
  // checking | landing | signup | login | claim | admin | dashboard | customer | legal
  const [screen, setScreen] = useState(LEGAL ? "legal" : BIZ ? "customer" : "checking");
  const [slug, setSlug] = useState(BIZ);
  const [claimUser, setClaimUser] = useState(null);

  // Sends a logged-in person to the right screen. Returns false if they have no business.
  // These flags live in app_metadata, which only the server can change.
  const openAccount = useCallback(async (user) => {
    if (user.app_metadata?.must_change_password === true) {
      setClaimUser(user);
      setScreen("claim");
      return true;
    }
    if (user.app_metadata?.is_admin === true) {
      setScreen("admin");
      return true;
    }
    const biz = await fetchBizByUserId(user.id);
    if (!biz) return false;
    setSlug(biz.slug);
    setScreen("dashboard");
    return true;
  }, []);

  const logOut = async () => {
    await supabase.auth.signOut();
    setClaimUser(null);
    setSlug(null);
    setScreen("landing");
  };

  useEffect(() => {
    if (LEGAL || BIZ) return;
    // ?page=home shows the website even when you are logged in
    if (PAGE === "home") return setScreen("landing");
    const fallback = PAGE === "admin" || PAGE === "login" ? "login" : "landing";
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        // Ask Supabase for the latest details, because the copy saved in the browser can be old
        const { data: fresh } = await supabase.auth.getUser();
        if (await openAccount(fresh?.user || data.session.user)) return;
      }
      setScreen(fallback);
    }).catch(() => setScreen(fallback));
  }, [openAccount]);

  useEffect(() => {
    if (screen !== "landing" && screen !== "checking") window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);

  return (
    <Suspense fallback={<Loading />}>
      {screen === "checking" && <Loading />}
      {screen === "legal" && <Legal page={PAGE} />}
      {screen === "landing" && <Landing goSignup={() => setScreen("signup")} goLogin={() => setScreen("login")} />}
      {(screen === "signup" || screen === "login") && (
        <Auth
          mode={screen}
          setMode={setScreen}
          onAuthed={(s) => { setSlug(s); setScreen("dashboard"); }}
          openAccount={openAccount}
        />
      )}
      {screen === "claim" && claimUser && (
        <Claim user={claimUser} onClaimed={openAccount} onLogout={logOut} onNeedLogin={() => { setClaimUser(null); setScreen("login"); }} />
      )}
      {screen === "admin" && <Admin onLogout={logOut} />}
      {screen === "dashboard" && slug && <Dashboard slug={slug} onLogout={logOut} />}
      {screen === "customer" && slug && <Customer slug={slug} />}
    </Suspense>
  );
}
