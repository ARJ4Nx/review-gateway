// Emails about shops: a new sign-up, close to the free limit, and at the free limit. Each is sent once per shop.
import { SITE_URL, supabase } from "./server.js";
import { emailOwner } from "./alert.js";
import { showLogin } from "../../src/lib/login.js";
import { TIERS } from "../../src/lib/plans.js";

const LIMIT = TIERS.free.limit;
const NEAR = LIMIT - 5;
const PER_DAY = 20; // so a flood of junk sign-ups can't use up the free emails

const EMAILS = {
  signup: { title: "New shop signed up", note: "They did it themselves, so they don't have a stand yet. Get in touch and offer to bring one." },
  near: { title: "Free reviews running out", note: `They get ${LIMIT} free. Get in touch now and ask if they want to carry on after that.` },
  full: { title: "Free reviews used up", note: "Their page still works and new reviews are saved, but they can't see new ones until they pick a plan. They can do that from Settings in their dashboard. If they don't want one, collect the stand." },
};

// Which emails this shop should have had by now
function due(biz, meta) {
  const kinds = [];
  if (meta.is_admin === true) return kinds;
  if (meta.made_by_admin !== true) kinds.push("signup");
  if ((biz.tier || "free") === "free") {
    if (biz.reviews_total >= LIMIT) kinds.push("full");
    else if (biz.reviews_total >= NEAR) kinds.push("near");
  }
  return kinds;
}

// Looks at one shop, or every shop if no slug is given, and sends anything not sent yet
export async function sendShopNotices(slug) {
  let find = supabase.from("businesses").select("id, user_id, name, tier, reviews_total, shop_notices(kind)");
  if (slug) find = find.eq("slug", slug);
  const { data: shops, error } = await find;
  if (error) throw error;

  for (const biz of shops) {
    const had = biz.shop_notices.map((n) => n.kind);
    // Most shops have nothing to send, so only look up the login when there might be something
    if (!due(biz, {}).some((k) => !had.includes(k)) || !biz.user_id) continue;
    const { data, error: userError } = await supabase.auth.admin.getUserById(biz.user_id);
    if (userError) throw userError;
    const contact = showLogin(data.user.email);

    for (const kind of due(biz, data.user.app_metadata || {}).filter((k) => !had.includes(k))) {
      const { count, error: countError } = await supabase
        .from("shop_notices").select("kind", { count: "exact", head: true })
        .gte("sent_at", new Date(Date.now() - 86400000).toISOString());
      if (countError) throw countError;
      if (count >= PER_DAY) return; // the nightly job sends the rest

      const sent = await emailOwner({
        once: `shop-${kind}/${biz.id}`,
        title: EMAILS[kind].title,
        subject: biz.name,
        rows: [["Shop", biz.name], ["Contact", contact], ...(kind === "signup" ? [] : [["Free reviews used", `${Math.min(biz.reviews_total, LIMIT)} of ${LIMIT}`]])],
        note: EMAILS[kind].note,
        links: [["Open your admin page", `${SITE_URL}/admin`]],
        replyTo: contact,
      });
      if (!sent) continue;
      const { error: saveError } = await supabase.from("shop_notices").upsert({ business_id: biz.id, kind }, { onConflict: "business_id,kind", ignoreDuplicates: true });
      if (saveError) throw saveError;
    }
  }
}
