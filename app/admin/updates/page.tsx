import { redirect } from "next/navigation";
import CommunityResourceForm from "@/components/CommunityResourceForm";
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
    <section className="dashboard-news" aria-labelledby="educator-news-title">
      <h1 id="educator-news-title">מה חדש?</h1>
      <p className="dashboard-news-body">{data?.body?.trim() || "אין כרגע עדכונים."}</p>
    </section>
    {data && actor.manager && <details className="section">
      <summary>עריכת העדכון למדריכות</summary>
      <CommunityResourceForm note key={data.version}>
      <input type="hidden" name="key" value="announcement" />
      <input type="hidden" name="version" value={data.version} />
      <label>עדכון למדריכות <textarea className="textarea" name="body" maxLength={6000} defaultValue={data.body} /></label>
      </CommunityResourceForm>
    </details>}
  </main>;
}
