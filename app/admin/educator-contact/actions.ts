"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { contactOptions, contactWebUrl, isContactChannel, whatsappNumber } from "@/lib/educator-contact-options";

export async function savePrimaryEducatorContact(form: FormData) {
  const failure = "לא הצלחנו לשמור את כפתור הפנייה.";
  const channel = form.get("channel");
  const rawTikTok = form.get("tiktok");
  if (!isContactChannel(channel) || typeof rawTikTok !== "string") return { error: failure };
  const tiktok = contactWebUrl(rawTikTok);
  if (rawTikTok.trim() && !tiktok) return { error: "יש להזין קישור מלא לטיקטוק." };

  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: failure };
  const db = createPublicServerClient();
  const { data: profile } = await db.from("educator_profiles")
    .select("id,phone,website_url,instagram_url,facebook_url,other_social_url").eq("owner_id", user.id).maybeSingle();
  if (!profile) return { error: failure };

  const savedLink = channel === "tiktok" ? tiktok
    : channel === "whatsapp" ? whatsappNumber(profile.phone)
      : contactWebUrl(profile[contactOptions[channel].field]);
  if (channel !== "whatsapp" && !savedLink) {
    return { error: "יש לשמור קודם קישור תקין לערוץ שבחרת בפרטי הכרטיס." };
  }

  const { data, error } = await db.from("educator_profiles")
    .update({ primary_contact: channel, tiktok_url: tiktok, updated_at: new Date().toISOString() })
    .eq("id", profile.id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) return { error: failure };
  revalidatePath("/admin");
  revalidatePath(`/educators/${profile.id}`);
  return { saved: true };
}
