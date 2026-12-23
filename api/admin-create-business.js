import {
  HttpError,
  SITE_URL,
  cleanLogin,
  handle,
  isEmailTaken,
  newTempPassword,
  readBody,
  requireAdmin,
  supabase,
} from "./_lib/server.js";
import { showLogin } from "../src/lib/login.js";

// Same rules as slugify in src/lib/data.js
const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function cleanGoogleLink(value) {
  const link = typeof value === "string" ? value.trim() : "";
  if (!link) return "";
  if (link.length > 2000 || !/^https:\/\/\S+$/i.test(link)) {
    throw new HttpError(400, "The Google link must start with https://");
  }
  return link;
}

async function slugExists(slug) {
  const { data, error } = await supabase.from("businesses").select("id").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

// Adds the business row. If the slug is taken, tries slug-2, slug-3 and so on.
async function insertBusiness(userId, name, googleLink) {
  const base = slugify(name) || "business";
  for (let n = 1; n <= 200; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (await slugExists(slug)) continue;
    const { error } = await supabase
      .from("businesses")
      .insert({ user_id: userId, slug, name, google_review_link: googleLink });
    if (!error) return slug;
    if (error.code !== "23505") throw error; // 23505 = someone took that slug a moment ago, so try the next
  }
  throw new HttpError(409, "Too many businesses with that name. Try a slightly different name.");
}

export default handle("POST", async (req) => {
  await requireAdmin(req);

  const body = readBody(req);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80) throw new HttpError(400, "Enter a business name (80 letters or fewer).");
  const email = cleanLogin(body.email);
  const password = newTempPassword();
  const googleLink = cleanGoogleLink(body.googleLink);

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // no email is sent to the business
    app_metadata: {
      must_change_password: true,
      made_by_admin: true,
    },
  });
  if (isEmailTaken(error)) throw new HttpError(409, "That email or phone number already has an account.");
  if (error) throw error;

  let slug;
  try {
    slug = await insertBusiness(data.user.id, name, googleLink);
  } catch (err) {
    // Do not leave a login behind with no business
    const { error: undoError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (undoError) console.error("Could not undo a half-made account:", data.user.id, undoError.message);
    throw err;
  }

  return { name, email: showLogin(email), password, slug, link: `${SITE_URL}/?biz=${slug}` };
});
