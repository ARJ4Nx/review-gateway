// "Forgot password?" on the log in page. Emails the shop a link to choose a new password.
// The answer is always the same, so nobody can use it to find out who has an account.
import { HttpError, SITE_URL, cleanLogin, handle, listAllUsers, readBody, supabase } from "./_lib/server.js";
import { sendEmail } from "./_lib/alert.js";
import { SUPPORT_EMAIL } from "../src/lib/plans.js";
import { isPhoneLogin } from "../src/lib/login.js";

const HOUR = 3600000;
const PER_HOUR = 3; // for one account
const PER_DAY = 30; // for everyone together, so this can't use up the free emails

async function sentSince(ms, userId) {
  let find = supabase.from("password_resets").select("id", { count: "exact", head: true }).gte("sent_at", new Date(Date.now() - ms).toISOString());
  if (userId) find = find.eq("user_id", userId);
  const { count, error } = await find;
  if (error) throw error;
  return count;
}

async function sendLink(email) {
  const user = (await listAllUsers()).find((u) => u.email === email);
  if (!user) return;
  if (await sentSince(HOUR, user.id) >= PER_HOUR) return;
  if (await sentSince(24 * HOUR) >= PER_DAY) {
    console.error("Daily limit for password emails reached.");
    return;
  }

  const { data: saved, error } = await supabase.from("password_resets").insert({ user_id: user.id }).select("id").single();
  if (error) throw error;
  const { data, error: linkError } = await supabase.auth.admin.generateLink({ type: "recovery", email });
  if (linkError) throw linkError;

  // The code sits after the #, so it is never sent to a server just by opening the page
  const link = `${SITE_URL}/reset#t=${data.properties.hashed_token}`;
  await sendEmail({
    once: `reset/${saved.id}`,
    to: email,
    from: `Review Gateway <${SUPPORT_EMAIL}>`,
    subject: "Choose a new password",
    text: `Someone asked to reset the password for your Review Gateway account.\n\nChoose a new password: ${link}\n\nThe link works once and runs out after a short time. If you asked more than once, use the newest email.\n\nIf this wasn't you, ignore this email. Your password hasn't changed.`,
    html: `<h2>Choose a new password</h2><p>Someone asked to reset the password for your Review Gateway account.</p><p><a href="${link}">Choose a new password</a></p><p>The link works once and runs out after a short time. If you asked more than once, use the newest email.</p><p>If this wasn't you, ignore this email. Your password hasn't changed.</p>`,
  });
}

export default handle("POST", async (req) => {
  const email = cleanLogin(readBody(req).login);
  if (isPhoneLogin(email)) throw new HttpError(400, `We can't email a phone number. Email us at ${SUPPORT_EMAIL} and we'll help you get back in.`);
  // Always takes a couple of seconds, so the time it takes doesn't give anything away either
  await Promise.all([
    sendLink(email).catch((err) => console.error("Password email failed:", err?.message)),
    new Promise((r) => setTimeout(r, 2000)),
  ]);
  return { ok: true };
});
