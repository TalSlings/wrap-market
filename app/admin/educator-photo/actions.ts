"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";

export async function replaceEducatorPhoto(data: FormData) {
  const failure = "לא הצלחנו לשמור את התמונה. אפשר לנסות שוב.";
  const image = data.get("photo");
  if (!(image instanceof File) || image.type !== "image/jpeg" || image.size > 750_000) return { error: failure };
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) return { error: failure };

  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: failure };

  const db = createPublicServerClient();
  const { data: profile } = await db.from("educator_profiles").select("id,photo_url").eq("owner_id", user.id).maybeSingle();
  if (!profile) return { error: "צריך לחבר את החשבון לכרטיס מדריכה כדי להעלות תמונה." };

  const storage = db.storage.from("profile-images");
  const path = `${user.id}/educator-${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await storage.upload(path, image, { contentType: "image/jpeg", upsert: false });
  if (uploadError) return { error: failure };

  const { data: saved, error: saveError } = await db.from("educator_profiles")
    .update({ photo_url: storage.getPublicUrl(path).data.publicUrl, updated_at: new Date().toISOString() })
    .eq("id", profile.id).eq("owner_id", user.id)
    .filter("photo_url", profile.photo_url === null ? "is" : "eq", profile.photo_url)
    .select("id").maybeSingle();
  if (saveError || !saved) {
    // Leave the upload in place on an ambiguous database error.
    if (!saveError) await storage.remove([path]);
    return { error: failure };
  }

  const oldPrefix = storage.getPublicUrl(`${user.id}/educator-`).data.publicUrl;
  if (profile.photo_url?.startsWith(oldPrefix)) {
    const filename = profile.photo_url.slice(oldPrefix.length);
    if (/^[a-f0-9-]{36}\.jpg$/.test(filename)) await storage.remove([`${user.id}/educator-${filename}`]);
  }

  revalidatePath("/admin");
  revalidatePath("/educators");
  revalidatePath(`/educators/${profile.id}`);
  return { url: storage.getPublicUrl(path).data.publicUrl };
}
