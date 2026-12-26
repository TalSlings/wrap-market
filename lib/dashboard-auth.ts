import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// React keeps these results within the current server render.
export const dashboardUser = cache(async () => {
  const client = await createClient();
  const { data } = await client.auth.getUser();
  return data.user;
});

export const dashboardContext = cache(async () => {
  const client = await createClient();
  return client.rpc("get_my_dashboard_context");
});
