// Which address shows which page. Every page has its own, so refresh and the phone's Back button work.
const PAGES = {
  "/": "home",
  "/home": "home",
  "/login": "login",
  "/forgot": "forgot",
  "/reset": "reset",
  "/setup": "setup",
  "/admin": "admin",
  "/dashboard": "dashboard",
  "/dashboard/reviews": "dashboard",
  "/dashboard/settings": "dashboard",
  "/trial": "trial",
  "/terms": "terms",
  "/privacy": "privacy",
  "/cookies": "cookies",
  "/copyright": "copyright",
};

const tidy = (path) => path.toLowerCase().replace(/\/+$/, "") || "/";

export function readRoute() {
  const path = tidy(window.location.pathname);
  const params = new URLSearchParams(window.location.search);
  // Stands and shared links use /?biz=<slug>. This must always keep working.
  if (path === "/" && params.get("biz")) return { page: "customer", path, slug: params.get("biz") };
  return { page: PAGES[path] || "missing", path, tab: path.split("/")[2] || "overview" };
}

// Links from before pages had their own address, like /?page=login, and the old sign-up page
export function upgradeOldLink() {
  const params = new URLSearchParams(window.location.search);
  const old = params.get("page");
  if (tidy(window.location.pathname) === "/signup" || (old?.toLowerCase() === "signup" && !params.get("biz"))) {
    window.history.replaceState(null, "", "/trial");
    return;
  }
  if (!old || params.get("biz")) return;
  params.delete("page");
  const rest = params.toString();
  const path = PAGES[`/${old.toLowerCase()}`] && old !== "home" ? `/${old.toLowerCase()}` : "/";
  window.history.replaceState(null, "", path + (rest ? `?${rest}` : "") + window.location.hash);
}

// Where a person should be sent instead, or null if they are in the right place.
// account: null = logged out, or { kind: "setup" | "admin" | "shop" }
export function sendTo(page, account) {
  const home = !account ? "/login" : { setup: "/setup", admin: "/admin", shop: "/dashboard" }[account.kind];
  if (page === "login") return account ? home : null;
  if (page === "setup") return account?.kind === "setup" ? null : home;
  if (page === "admin") return account?.kind === "admin" ? null : home;
  if (page === "dashboard") return account?.kind === "shop" ? null : home;
  return null;
}
