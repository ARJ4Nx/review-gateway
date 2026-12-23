// The website calls this after a sign-up or a review. It only says "have a look at this shop":
// the server checks the real numbers itself, so calling it for no reason does nothing.
import { HttpError, handle, readBody } from "./_lib/server.js";
import { sendShopNotices } from "./_lib/notices.js";

export default handle("POST", async (req) => {
  const { slug } = readBody(req);
  if (typeof slug !== "string" || !slug || slug.length > 200) throw new HttpError(400, "Bad request.");
  await sendShopNotices(slug);
  return { ok: true };
});
