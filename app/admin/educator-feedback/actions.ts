"use server";

import { revalidatePath } from "next/cache";
import { feedbackConfig, UUID } from "@/lib/educator-feedback";
import { createClient } from "@/lib/supabase/server";

export async function moderateExperience(formData: FormData) {
  const config = feedbackConfig();
  const { data: { user } } = await (await createClient()).auth.getUser();
  const id = formData.get("id");
  const status = formData.get("status");
  if (!config || user?.id !== config.primaryId || typeof id !== "string" || !UUID.test(id) ||
    (status !== "published" && status !== "declined")) return;

  const { error } = await config.db.from("educator_experiences").update({ status }).eq("id", id);
  if (error) throw new Error("Could not update educator experience");
  revalidatePath("/admin/educator-feedback");
}
