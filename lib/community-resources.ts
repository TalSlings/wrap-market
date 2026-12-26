import { dashboardContext, dashboardUser } from "@/lib/dashboard-auth";
import "server-only";

import { createPublicServerClient } from "@/lib/supabase/public-server";
import { createClient } from "@/lib/supabase/server";
import { stableScore } from "@/lib/educators";

export const resourcePages = { whatsapp: "/whatsapp", "second-hand": "/second-hand" } as const;
export type ResourceKind = keyof typeof resourcePages;
export const resourceId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const publicFields = "id,kind,title,description,image_url,network,network_position";

export function resourceDb() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Resource database unavailable");
  return createPublicServerClient();
}

export async function resourceActor() {
  const client = await createClient();
  const user = await dashboardUser();
  if (!user) return null;
  const [context, workspace, legacy] = await Promise.all([
    dashboardContext(),
    client.rpc("get_my_educator_workspace"),
    client.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  const manager = Boolean(context.data?.is_manager || legacy.data);
  if (!manager && context.data?.is_instructor !== true && workspace.data?.review_status !== "approved") return null;
  return { id: user.id, manager, profileId: workspace.data?.id ?? null };
}

export function resourceUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function stableResources<T>(items: T[], key: (item: T) => string) {
  return items.sort((a, b) => stableScore(key(a)) - stableScore(key(b)) || key(a).localeCompare(key(b)));
}

export async function publicResources(kind: ResourceKind, profileId?: string) {
  let query = resourceDb().from("community_resources").select(`${publicFields},destination`).eq("kind", kind).eq("hidden", false).is("deleted_at", null);
  if (profileId) query = query.contains("display_profile_ids", [profileId]);
  const { data, error } = await query;
  if (error) throw new Error("Resources unavailable");
  return stableResources(data.map(({ destination, ...item }) => ({
    ...item, whatsappInvite: resourceUrl(destination)?.hostname === "chat.whatsapp.com",
  })), (item) => item.id);
}
