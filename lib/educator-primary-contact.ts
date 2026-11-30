import "server-only";

import { createPublicServerClient } from "@/lib/supabase/public-server";
import { contactOptions, contactWebUrl, isContactChannel, whatsappNumber } from "./educator-contact-options";

export async function primaryEducatorContact(id: string) {
  const { data } = await createPublicServerClient().from("educator_profiles")
    .select("primary_contact,tiktok_url,phone,website_url,instagram_url,facebook_url,other_social_url")
    .eq("id", id).eq("published", true).in("status", ["active", "paused"]).maybeSingle();
  const channel = isContactChannel(data?.primary_contact) ? data.primary_contact : "whatsapp";
  const url = channel !== "whatsapp" && data ? contactWebUrl(data[contactOptions[channel].field]) : null;
  if (url) return { channel, url, external: true };
  if (whatsappNumber(data?.phone)) {
    return { channel: "whatsapp" as const, url: `/api/educators/${id}/contact?channel=whatsapp`, external: true };
  }
  return { channel: null, url: "#educator-contact", external: false };
}
