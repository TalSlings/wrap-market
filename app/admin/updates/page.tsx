import { redirect } from "next/navigation";
import CommunityResourceForm from "@/components/CommunityResourceForm";
import EducatorDashboardNav from "@/components/EducatorDashboardNav";
import { resourceActor, resourceDb } from "@/lib/community-resources";

export const dynamic = "force-dynamic";
export const metadata = { title: "עדכונים למדריכות", robots: { index: false, follow: false } };

export default async function EducatorUpdates() {
  const actor = await resourceActor();
  if (!actor) redirect("/admin");
  const { data, error } = await resourceDb().from("community_resource_notes").select("body,version")
    .eq("key", "announcement").maybeSingle();
  if (error) throw new Error("Educator updates unavailable");

  return <main className="page">
    <EducatorDashboardNav current="/admin/updates" />
    <h1>עדכונים למדריכות</h1>
    {data && actor.manager ? <CommunityResourceForm note key={data.version}>
      <input type="hidden" name="key" value="announcement" />
      <input type="hidden" name="version" value={data.version} />
      <label>עדכון למדריכות <textarea className="textarea" name="body" maxLength={6000} defaultValue={data.body} /></label>
    </CommunityResourceForm> : <p className="community-resource-text">{data?.body || "אין כרגע עדכונים."}</p>}
  </main>;
}
