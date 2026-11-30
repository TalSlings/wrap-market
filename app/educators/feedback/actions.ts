"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { feedbackMailer } from "@/lib/feedback-mail";
import { feedbackConfig, TAL_EDUCATOR_ID, UUID } from "@/lib/educator-feedback";
import { createClient } from "@/lib/supabase/server";

const unavailable = "לא הצלחנו לשלוח כרגע. אפשר לנסות שוב.";
const limited = "היו כמה ניסיונות שליחה בזמן האחרון. אפשר לנסות שוב מאוחר יותר.";

type Config = NonNullable<ReturnType<typeof feedbackConfig>>;

async function recordAttempt(config: Config, id: string, kind: "experience" | "private", body: string, authenticated: boolean) {
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const hash = (value: string) => createHmac("sha256", config.key).update(value).digest("hex");
  const flags: string[] = [];
  if (kind === "experience") {
    if (/(https?:\/\/|www\.|\b\w+\.(com|net|org|il)\b)/i.test(body)) flags.push("link");
    if (/(קוד קופון|לחצו כאן|רכשו עכשיו|מבצע בלעדי|promo code|buy now)/i.test(body)) flags.push("promotion");
  }
  const { data, error } = await config.db.rpc("record_educator_feedback_attempt", {
    p_id: id, p_kind: kind, p_sender_key: hash(`sender:${ip}`),
    p_content_key: kind === "experience" ? hash(`body:${body.toLowerCase().replace(/\s+/g, " ")}`) : null,
    p_flags: flags, p_authenticated: authenticated,
  });
  return error ? unavailable : data ? null : limited;
}

async function publicEducator(config: Config, id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await config.db.from("educator_profiles").select("id,full_name")
    .eq("id", id).eq("published", true).in("status", ["active", "paused"]).maybeSingle();
  return data;
}

export async function submitExperience(id: string, educatorId: string, text: string) {
  const config = feedbackConfig();
  if (typeof text !== "string" || typeof id !== "string" || typeof educatorId !== "string") return { error: unavailable };
  const body = text.trim();
  if (!config || !UUID.test(id) || !body || body.length > 3000) return { error: unavailable };
  if (!await publicEducator(config, educatorId)) return { error: unavailable };

  const { data: { user } } = await (await createClient()).auth.getUser();
  const error = await recordAttempt(config, id, "experience", body, Boolean(user));
  if (error) return { error };
  if (!user) return { login: true };

  const { error: insertError } = await config.db.from("educator_experiences").upsert(
    { id, educator_id: educatorId, author_id: user.id, body },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (insertError) return { error: unavailable };
  await config.db.from("educator_feedback_attempts").update({ submitted_at: new Date().toISOString() }).eq("id", id);
  return { sent: true };
}

export async function submitPrivateFeedback(id: string, educatorId: string, text: string, phone: string, useAlternate: boolean) {
  const config = feedbackConfig();
  if (typeof text !== "string" || typeof id !== "string" || typeof educatorId !== "string") return { error: unavailable };
  const body = text.trim();
  if (typeof phone !== "string" || typeof useAlternate !== "boolean") return { error: unavailable };
  const number = phone.trim();
  if (!config || !UUID.test(id) || !body || body.length > 3000) return { error: unavailable };
  if (number && (!/^\+?[\d ()-]{7,24}$/.test(number) ||
    !/^\d{7,15}$/.test(number.replace(/\D/g, "")))) return { error: "יש להזין מספר טלפון תקין." };

  const educator = educatorId ? await publicEducator(config, educatorId) : null;
  if (educatorId && !educator) return { error: "המדריכה שנבחרה אינה זמינה. אפשר לשלוח בלי לציין מדריכה." };
  const alternate = educatorId === TAL_EDUCATOR_ID || useAlternate;
  if (alternate && (!config.alternate || educatorId && educatorId === config.alternate.educatorId)) {
    return { error: "מקבלת הפנייה החלופית אינה זמינה לפנייה הזו." };
  }
  const recipientId = alternate ? config.alternate!.id : config.primaryId;
  const error = await recordAttempt(config, id, "private", body, false);
  if (error) return { error };
  const { data: inserted, error: insertError } = await config.db.from("educator_private_feedback").upsert({
    id, recipient_id: recipientId, educator_id: educator?.id || null,
    educator_name: educator?.full_name || null, body, phone: number || null,
  }, { onConflict: "id", ignoreDuplicates: true }).select("id").maybeSingle();
  if (insertError) return { error: unavailable };

  if (inserted) after(async () => {
    try {
      const send = feedbackMailer();
      if (!send) return;
      const { data, error } = await config.db.auth.admin.getUserById(recipientId);
      if (error || !data.user?.email || !data.user.email_confirmed_at) {
        console.error("Educator feedback notification recipient email unavailable");
        return;
      }
      await send(data.user.email);
    } catch {
      console.error("Educator feedback email could not be sent");
    }
  });
  return { sent: true };
}

export async function markExperienceResumed(id: string) {
  const config = feedbackConfig();
  if (!config || typeof id !== "string" || !UUID.test(id)) return;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return;
  await config.db.from("educator_feedback_attempts").update({ authenticated_at: new Date().toISOString() })
    .eq("id", id).eq("kind", "experience").eq("started_signed_out", true).is("authenticated_at", null);
}
