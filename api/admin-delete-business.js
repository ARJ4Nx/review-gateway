import { HttpError, deleteUserAndData, handle, readBody, requireAdmin, supabase } from "./_lib/server.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default handle("POST", async (req) => {
  await requireAdmin(req);

  const { businessId } = readBody(req);
  if (typeof businessId !== "string" || !UUID.test(businessId)) throw new HttpError(400, "Bad request.");

  const { data: biz, error } = await supabase
    .from("businesses")
    .select("id, user_id")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw error;
  if (!biz) throw new HttpError(404, "That business is already gone.");

  if (biz.user_id) {
    const { data, error: userError } = await supabase.auth.admin.getUserById(biz.user_id);
    if (userError) throw userError;
    await deleteUserAndData(data.user);
  } else {
    // A business with no login attached: its reviews go with it
    const { error: deleteError } = await supabase.from("businesses").delete().eq("id", biz.id);
    if (deleteError) throw deleteError;
  }

  return { deleted: true };
});
