// Shared helpers for the server functions.
// Files in a folder starting with "_" are not turned into public URLs by Vercel.
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { readLogin } from "../../src/lib/login.js";

export const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The live address that goes on the NFC cards. Keep it the same as SITE_URL in src/lib/plans.js.
export const SITE_URL = "https://reviewgateway.co.uk";

// Every pre-made account gets its own temporary password that is easy to read out, like maple-tiger-482.
// The owner must change it at first login.
const WORDS = (
  "apple amber anchor badger bamboo basket beacon berry bridge butter candle canyon carrot castle cherry clover " +
  "cobalt comet copper coral cotton dolphin dragon eagle ember falcon feather forest garden ginger harbour hazel " +
  "island jacket jungle ladder lantern lemon maple marble meadow mango melon ocean olive orange otter panda " +
  "pepper pillow planet pocket puffin rabbit ribbon river rocket saddle silver spider summer sunset tiger tulip velvet walnut willow window"
).split(" ");
export const newTempPassword = () =>
  `${WORDS[randomInt(WORDS.length)]}-${WORDS[randomInt(WORDS.length)]}-${randomInt(100, 1000)}`;

// An error that is safe to show to the person using the site
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps a function: checks the method, and turns errors into tidy JSON replies
export function handle(method, fn) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== method) {
      res.setHeader("Allow", method);
      return res.status(405).json({ error: "Method not allowed" });
    }
    try {
      return res.status(200).json(await fn(req));
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
      console.error("Function failed:", err?.message);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  };
}

export function bearerToken(req) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  return match ? match[1] : "";
}

// Who is calling? Asks Supabase, so the answer is always up to date and cannot be faked.
export async function requireUser(req) {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, "Please log in.");
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, "Please log in again.");
  return { user: data.user, token };
}

export async function requireAdmin(req) {
  const { user } = await requireUser(req);
  if (user.app_metadata?.is_admin !== true) throw new HttpError(403, "Admins only.");
  return user;
}

export function readBody(req) {
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    throw new HttpError(400, "Bad request.");
  }
  if (!body || typeof body !== "object") throw new HttpError(400, "Bad request.");
  return body;
}

// An email or phone number, turned into the address our login system uses
export function cleanLogin(value) {
  const email = readLogin(value);
  if (!email) throw new HttpError(400, "Enter a real email or phone number.");
  return email;
}

export const isEmailTaken = (error) => error?.code === "email_exists" || error?.code === "user_already_exists";

export async function listAllUsers() {
  const users = [];
  const perPage = 1000;
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < perPage) return users;
  }
}

// Deleting the login also deletes its business and reviews in the same step,
// because the database foreign keys are set to ON DELETE CASCADE.
export async function deleteUserAndData(user) {
  if (user.app_metadata?.is_admin === true) throw new HttpError(403, "Admin accounts cannot be deleted.");
  const { error } = await supabase.auth.admin.deleteUser(user.id);
  if (error) throw error;
}
