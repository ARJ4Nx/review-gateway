import { SITE_URL, handle, listAllUsers, requireAdmin, supabase } from "./_lib/server.js";
import { showLogin } from "../src/lib/login.js";

export default handle("GET", async (req) => {
  await requireAdmin(req);

  const [users, { data: rows, error }] = await Promise.all([
    listAllUsers(),
    supabase
      .from("businesses")
      .select("id, user_id, name, slug, tier, created_at, reviews(count)")
      .order("created_at", { ascending: false }),
  ]);
  if (error) throw error;

  const usersById = new Map(users.map((u) => [u.id, u]));

  const businesses = rows
    .filter((b) => usersById.get(b.user_id)?.app_metadata?.is_admin !== true) // leave out the admin's own business
    .map((b) => {
      const user = usersById.get(b.user_id);
      const meta = user?.app_metadata || {};
      return {
        id: b.id,
        name: b.name,
        slug: b.slug,
        link: `${SITE_URL}/?biz=${b.slug}`,
        email: showLogin(user?.email),
        tier: b.tier || "free",
        createdAt: b.created_at,
        lastSignIn: user?.last_sign_in_at || null,
        reviewCount: b.reviews?.[0]?.count ?? 0,
        // waiting = still on the temporary password, claimed = owner took it over, self = normal public sign-up
        status: meta.must_change_password === true ? "waiting" : meta.made_by_admin === true ? "claimed" : "self",
      };
    });

  return { businesses };
});
