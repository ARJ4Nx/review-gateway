import { HttpError, SITE_URL, handle, newTempPassword, readBody, requireAdmin, supabase } from "./_lib/server.js";
import { showLogin } from "../src/lib/login.js";

// Gives a shop that hasn't logged in yet a new temporary password. Accounts the owner has taken over are never touched.
export default handle("POST", async (req) => {
  await requireAdmin(req);
  const { businessId } = readBody(req);
  const { data: biz, error } = await supabase
    .from("businesses").select("name, slug, user_id").eq("id", String(businessId)).maybeSingle();
  if (error || !biz) throw new HttpError(404, "Couldn't find that business.");

  const { data, error: userError } = await supabase.auth.admin.getUserById(biz.user_id);
  if (userError) throw userError;
  const meta = data.user.app_metadata || {};
  if (meta.is_admin === true || meta.must_change_password !== true) {
    throw new HttpError(403, "The owner has already set their own password.");
  }

  const password = newTempPassword();
  const { error: saveError } = await supabase.auth.admin.updateUserById(biz.user_id, { password });
  if (saveError) throw saveError;
  return { name: biz.name, email: showLogin(data.user.email), password, slug: biz.slug, link: `${SITE_URL}/?biz=${biz.slug}` };
});
