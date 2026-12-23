import { createClient } from "@supabase/supabase-js";
import {
  HttpError,
  cleanLogin,
  handle,
  listAllUsers,
  readBody,
  requireUser,
  supabase,
} from "./_lib/server.js";

// Is this the password the account already has? Uses its own connection so the shared one stays logged out.
async function isCurrentPassword(email, password) {
  const once = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await once.auth.signInWithPassword({ email, password });
  return Boolean(data?.session);
}

export default handle("POST", async (req) => {
  const { user, token } = await requireUser(req);
  if (user.app_metadata?.must_change_password !== true) {
    throw new HttpError(403, "This account is already set up.");
  }

  const body = readBody(req);
  const email = cleanLogin(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 10) throw new HttpError(400, "Your password needs at least 10 characters.");
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, "That password is too long. Use 72 characters or fewer.");
  if (await isCurrentPassword(user.email, password)) {
    throw new HttpError(400, "Choose a different password from the temporary one.");
  }

  // Supabase only gives a vague error for this, so check first and explain it clearly
  if (email !== user.email && (await listAllUsers()).some((u) => u.id !== user.id && u.email === email)) {
    throw new HttpError(409, "That email or phone number is already used by another account.");
  }

  // Supabase keeps the other app_metadata values and only changes the ones given here
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    email,
    password,
    email_confirm: true,
    app_metadata: { must_change_password: false, claimed_at: new Date().toISOString() },
  });
  if (error?.code === "weak_password") throw new HttpError(400, "That password is too easy to guess. Try another one.");
  if (error) throw error;

  // Log out anyone who got in with the temporary password. The browser then logs in with the new one.
  const { error: signOutError } = await supabase.auth.admin.signOut(token, "global");
  if (signOutError) console.error("Could not end old sessions:", signOutError.message);

  return { claimed: true, email };
});
