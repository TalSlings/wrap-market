import { Suspense } from "react";
import EducatorDashboardNav from "@/components/EducatorDashboardNav";
import { feedbackConfig } from "@/lib/educator-feedback";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return children;
  const { data: context } = await s.rpc("get_my_dashboard_context");
  const manager = context?.is_manager === true;
  const resources = manager || context?.is_instructor === true || context?.educator_review_status === "approved";
  const config = feedbackConfig();
  const feedback = user.id === config?.primaryId || user.id === config?.alternate?.id;
  const dashboard = resources || context?.has_educator_profile;
  return <>
    {dashboard && <div className="page dashboard-nav-wrap">
      <Suspense><EducatorDashboardNav manager={manager} resources={resources} feedback={feedback} /></Suspense>
    </div>}
    {children}
  </>;
}
