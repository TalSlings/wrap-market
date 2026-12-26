import { dashboardContext, dashboardUser } from "@/lib/dashboard-auth";
import { Suspense } from "react";
import DashboardWhatsNew from "@/components/DashboardWhatsNew";
import { resourceDb } from "@/lib/community-resources";
import EducatorDashboardNav from "@/components/EducatorDashboardNav";
import { feedbackConfig } from "@/lib/educator-feedback";

async function LatestDashboardUpdate({ userId }: { userId: string }) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data } = await resourceDb().from("community_resource_notes")
    .select("body,version").eq("key", "announcement").maybeSingle();
  const body = data?.body?.trim();
  if (!data || !body) return null;

  return <DashboardWhatsNew body={body} version={data.version} userId={userId} />;
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await dashboardUser();
  if (!user) return children;
  const { data: context } = await dashboardContext();
  const manager = context?.is_manager === true;
  const resources = manager || context?.is_instructor === true || context?.educator_review_status === "approved";
  const config = feedbackConfig();
  const feedback = user.id === config?.primaryId || user.id === config?.alternate?.id;
  const dashboard = resources || context?.has_educator_profile;
  return <>
    {dashboard && <div className="page dashboard-nav-wrap">
      <Suspense><EducatorDashboardNav manager={manager} resources={resources} feedback={feedback} /></Suspense>
      {resources && <Suspense><LatestDashboardUpdate userId={user.id} /></Suspense>}
    </div>}
    {children}
  </>;
}
