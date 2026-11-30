import "server-only";

import { createClient } from "@supabase/supabase-js";

export const TAL_EDUCATOR_ID = "64db32ab-5f54-45f1-bd13-6c5739076af6";
export const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function feedbackConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const primaryId = process.env.EDUCATOR_FEEDBACK_OWNER_ID;
  if (!url || !key || !primaryId || !UUID.test(primaryId)) return null;

  const alternateId = process.env.EDUCATOR_FEEDBACK_ALTERNATE_ID;
  const alternateName = process.env.EDUCATOR_FEEDBACK_ALTERNATE_NAME?.trim();
  const alternateRelation = process.env.EDUCATOR_FEEDBACK_ALTERNATE_RELATION?.trim();
  const alternateEducatorId = process.env.EDUCATOR_FEEDBACK_ALTERNATE_EDUCATOR_ID;
  const alternate = alternateId && UUID.test(alternateId) && alternateId !== primaryId &&
    alternateName && alternateRelation
    ? { id: alternateId, name: alternateName, relation: alternateRelation, educatorId: alternateEducatorId }
    : null;

  return {
    db: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
    key, primaryId, alternate,
  };
}

export async function publishedExperiences(educatorId: string) {
  const config = feedbackConfig();
  if (!config) return null;
  const { data, error } = await config.db.from("educator_experiences")
    .select("id,body").eq("educator_id", educatorId).eq("status", "published")
    .order("created_at", { ascending: false });
  return error ? null : data;
}
