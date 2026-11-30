"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { contactOptions, contactWebUrl, isContactChannel, whatsappNumber } from "@/lib/educator-contact-options";

export async function savePrimaryEducatorContact(form: FormData) {
  const failure = "לא הצלחנו לשמור את כפתור הפנייה.";
  const channel = form.get("channel");
  if (!isContactChannel(channel)) return { error: failure };

  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: failure };
  const db = createPublicServerClient();
  const { data: profile } = await db.from("educator_profiles")
    .select("id,phone,website_url,instagram_url,facebook_url,tiktok_url,other_social_url").eq("owner_id", user.id).maybeSingle();
  if (!profile) return { error: failure };

  const savedLink = channel === "whatsapp" ? whatsappNumber(profile.phone)
    : contactWebUrl(profile[contactOptions[channel].field]);
  if (channel !== "whatsapp" && !savedLink) {
    return { error: "יש לשמור קודם קישור תקין לערוץ שבחרת בפרטי הכרטיס." };
  }

  const { data, error } = await db.from("educator_profiles")
    .update({ primary_contact: channel, updated_at: new Date().toISOString() })
    .eq("id", profile.id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) return { error: failure };
  revalidatePath("/admin");
  revalidatePath(`/educators/${profile.id}`);
  return { saved: true };
}

export async function saveEducatorTikTok(rawUrl: string) {
  if (typeof rawUrl !== "string") return false;
  const url = contactWebUrl(rawUrl);
  if (rawUrl.trim() && !url) return false;

  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const { data, error } = await createPublicServerClient().from("educator_profiles")
    .update({ tiktok_url: url, updated_at: new Date().toISOString() })
    .eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) return false;
  revalidatePath("/admin");
  revalidatePath(`/educators/${data.id}`);
  return true;
}
