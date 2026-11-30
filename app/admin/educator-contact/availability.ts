"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";

export async function saveEducatorAvailability(status: "active" | "paused") {
  if (status !== "active" && status !== "paused") return false;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;

  const { data, error } = await createPublicServerClient().from("educator_profiles")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("owner_id", user.id).eq("review_status", "approved").eq("published", true)
    .in("status", ["active", "paused"]).select("id").maybeSingle();
  if (error || !data) return false;

  revalidatePath("/admin");
  revalidatePath("/educators");
  revalidatePath(`/educators/${data.id}`);
  return true;
}
