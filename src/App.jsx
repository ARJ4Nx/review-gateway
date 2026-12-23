import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import { fetchBizByUserId } from "./lib/data.js";
import { readRoute, sendTo, upgradeOldLink } from "./lib/route.js";
import Customer from "./screens/Customer.jsx";
import { Loading, Notice } from "./screens/Shell.jsx";

// Loaded only when needed, so customers who tap a stand get a small, fast page
const Landing = lazy(() => import("./landing/Landing.jsx"));
const Legal = lazy(() => import("./screens/Legal.jsx"));
const Auth = lazy(() => import("./screens/Auth.jsx"));
const Forgot = lazy(() => import("./screens/Forgot.jsx"));
const Reset = lazy(() => import("./screens/Reset.jsx"));
const Claim = lazy(() => import("./screens/Claim.jsx"));
const Admin = lazy(() => import("./screens/Admin.jsx"));
const Trial = lazy(() => import("./screens/Trial.jsx"));
const Dashboard = lazy(() => import("./screens/Dashboard.jsx"));

upgradeOldLink();

const NEEDS_ACCOUNT = ["login", "setup", "admin", "dashboard"];
const TITLES = { home: "Review Gateway", login: "Log in", forgot: "Forgot your password?", reset: "Choose a new password", setup: "Set up your account", admin: "Shop accounts", dashboard: "Dashboard", trial: "Book a free trial", terms: "Terms of Service", privacy: "Privacy Policy", cookies: "Cookies Policy", copyright: "Copyright", missing: "Page not found" };

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [account, setAccount] = useState(undefined); // undefined = not checked yet, null = logged out
  const [offline, setOffline] = useState(false);
  const { page } = route;

  const go = useCallback((path, replace) => {
    window.history[replace ? "replaceState" : "pushState"](null, "", path);
    setRoute(readRoute());
  }, []);

  useEffect(() => {
    const back = () => setRoute(readRoute());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  // Works out what kind of account this is. Returns false if they have no business.
  // These flags live in app_metadata, which only the server can change.
  const openAccount = useCallback(async (user) => {
    if (user.app_metadata?.must_change_password === true) {
      setAccount({ kind: "setup", user });
      return true;
    }
    if (user.app_metadata?.is_admin === true) {
      setAccount({ kind: "admin" });
      return true;
    }
    const biz = await fetchBizByUserId(user.id);
    if (!biz) return false;
    setAccount({ kind: "shop", slug: biz.slug });
    return true;
  }, []);

  const needsAccount = NEEDS_ACCOUNT.includes(page);
  useEffect(() => {
    if (!needsAccount || account !== undefined || offline) return;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return setAccount(null);
      // Ask Supabase for the latest details, because the copy saved in the browser can be old
      const { data: fresh, error } = await supabase.auth.getUser();
      if (error && error.name === "AuthRetryableFetchError") throw error;
      if (!fresh?.user || !(await openAccount(fresh.user))) setAccount(null);
    })().catch(() => setOffline(true));
  }, [needsAccount, account, offline, openAccount]);

  const checking = needsAccount && account === undefined;
  const target = needsAccount && !checking ? sendTo(page, account) : null;
  useEffect(() => { if (target) go(target, true); }, [target, go]);

  useEffect(() => {
    if (TITLES[page]) document.title = page === "home" ? TITLES.home : `${TITLES[page]} | Review Gateway`;
    if (page !== "home") window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);

  const logOut = async () => {
    await supabase.auth.signOut();
    setAccount(null);
    go("/", true);
  };

  if (needsAccount && offline) {
    return (
      <Notice title="This page didn't load">
        <p>Check your signal and try again.</p>
        <button type="button" className="btn" onClick={() => setOffline(false)}>Try again</button>
      </Notice>
    );
  }
  if (checking || target) return <Loading />;

  return (
    <Suspense fallback={<Loading />}>
      {page === "home" && <Landing goLogin={() => go("/login")} goTrial={() => go("/trial")} />}
      {page === "trial" && <Trial />}
      {["terms", "privacy", "cookies", "copyright"].includes(page) && <Legal page={page} />}
      {page === "login" && <Auth openAccount={openAccount} />}
      {page === "forgot" && <Forgot />}
      {page === "reset" && <Reset openAccount={openAccount} onDone={() => go("/login", true)} />}
      {page === "setup" && <Claim user={account.user} onClaimed={openAccount} onLogout={logOut} onNeedLogin={() => setAccount(null)} />}
      {page === "admin" && <Admin onLogout={logOut} />}
      {page === "dashboard" && (
        <Dashboard slug={account.slug} onLogout={logOut} tab={route.tab} onTab={(t) => go(t === "overview" ? "/dashboard" : `/dashboard/${t}`)} />
      )}
      {page === "customer" && <Customer slug={route.slug} />}
      {page === "missing" && (
        <Notice title="We couldn't find that page">
          <p>The address might be typed wrong.</p>
          <a className="btn" href="/">Go to the home page</a>
        </Notice>
      )}
    </Suspense>
  );
}
