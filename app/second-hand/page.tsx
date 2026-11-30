import Link from "next/link";
import CommunityResourceList from "@/components/CommunityResourceList";
import { publicResources, resourceDb } from "@/lib/community-resources";

export const dynamic = "force-dynamic";
export const metadata = { title: "איפה לקנות יד 2", robots: { index: false, follow: false } };

export default async function SecondHandPage() {
  const [items, note] = await Promise.all([
    publicResources("second-hand"),
    resourceDb().from("community_resource_notes").select("body").eq("key", "second-hand").maybeSingle(),
  ]);
  return <main className="page">
    <h1>איפה לקנות יד 2</h1>
    {note.data?.body && <section className="section">
      <h2>איפה כדאי להתחיל לחפש?</h2>
      <p className="community-resource-text">{note.data.body}</p>
    </section>}
    <section className="section">
      <h2>רק ארוגים (וטבעות)</h2>
      <p>לוח היד השנייה של קשרים למנשאים ארוגים ומנשאי טבעות.</p>
      <Link className="btn" href="/market">לשוק הארוגים</Link>
    </section>
    {!!items.length && <p>לפתיחת קישורים חיצוניים יש להתחבר לאתר.</p>}
    <CommunityResourceList items={items} />
  </main>;
}
