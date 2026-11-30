import Link from "next/link";
import { redirect } from "next/navigation";
import CommunityResourceForm from "@/components/CommunityResourceForm";
import { resourceActor, resourceDb } from "@/lib/community-resources";
import { approveResourceNote, restoreResourceVersion, reviewResource } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "קבוצות ומשאבים", robots: { index: false, follow: false } };

type Resource = {
  id: string; kind: string; title: string; description: string; image_url: string | null;
  destination: string; network: string | null; profile_id: string | null; editor_ids: string[];
  community: boolean; version: number; owner_id: string | null; pending: boolean; hidden: boolean;
};

export default async function ResourcesDashboard() {
  const actor = await resourceActor();
  if (!actor) redirect("/admin");
  const db = resourceDb();
  const [resources, educators, notes, history] = await Promise.all([
    db.from("community_resources").select("*").returns<Resource[]>(),
    db.from("educator_profiles").select("owner_id,full_name").eq("review_status", "approved").not("owner_id", "is", null).order("full_name"),
    db.from("community_resource_notes").select("*"),
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .order("id", { ascending: false }).limit(30) : null,
  ]);
  if (resources.error || educators.error || notes.error) throw new Error("Resources workspace unavailable");
  const recommendation = notes.data.find((note) => note.key === "second-hand");
  const announcement = notes.data.find((note) => note.key === "announcement");
  const rows = resources.data.filter((row) =>
    actor.manager || row.owner_id === actor.id || row.editor_ids.includes(actor.id) || row.community,
  ).sort((a, b) => Number(b.pending) - Number(a.pending) || a.title.localeCompare(b.title, "he"));

  const { manager, id: actorId } = actor;

  function resourceForm(kind: string, resource?: Resource) {
    const manages = !resource || manager || resource.owner_id === actorId;
    const mine = !resource || resource.owner_id === actorId;
    return <CommunityResourceForm key={resource?.version}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={resource?.id || ""} />
      <input type="hidden" name="version" value={resource?.version || 0} />
      <label>שם <input className="input" name="title" required maxLength={120} defaultValue={resource?.title} /></label>
      <label>תיאור <textarea className="textarea" name="description" maxLength={2500} defaultValue={resource?.description} /></label>
      <label>{kind === "whatsapp" ? "קישור הזמנה לוואטסאפ" : "קישור למשאב"} <input className="input" name="destination" type="url" required dir="ltr" defaultValue={resource?.destination} /></label>
      <label>העלאת תמונה (רשות) <input name="imageFile" type="file" accept="image/*" /></label>
      <label>או כתובת תמונה (רשות) <input className="input" name="image" type="url" dir="ltr" defaultValue={resource?.image_url || ""} /></label>
      {kind === "whatsapp" && <>
        <label>שם הרשת, לקיבוץ עם קבוצות נוספות (רשות) <input className="input" name="network" maxLength={100} defaultValue={resource?.network || ""} /></label>
        {mine && actor?.profileId && <label><input type="checkbox" name="onProfile" defaultChecked={Boolean(resource?.profile_id)} /> זו קבוצה שלי. הציגי אותה בכרטיס המדריכה שלי</label>}
      </>}
      {manages && kind === "second-hand" && <label><input type="checkbox" name="community" defaultChecked={resource?.community} /> תרומה לקהילה. כל המדריכות יכולות לערוך</label>}
      {manages && <details>
        <summary>מדריכות נוספות שיכולות לערוך</summary>
        {educators.data!.filter((person) => person.owner_id !== (resource?.owner_id ?? actor?.id)).map((person) => (
          <div key={person.owner_id}><label><input type="checkbox" name="editors" value={person.owner_id}
            defaultChecked={resource?.editor_ids.includes(person.owner_id)} /> {person.full_name}</label></div>
        ))}
      </details>}
    </CommunityResourceForm>;
  }

  return <main className="page">
    <nav className="toolbar" aria-label="לוח הבקרה">
      <Link className="btn" href="/admin">לוח בקרה</Link>
      <Link className="btn primary" href="/admin/resources" aria-current="page">קבוצות ומשאבים</Link>
    </nav>
    <h1>קבוצות ומשאבים</h1>
    <p><Link href="/whatsapp-groups">קבוצות וואטסאפ באתר</Link> · <Link href="/second-hand">איפה לקנות יד 2 באתר</Link></p>
    {announcement && <section className="section">
      <h2>עדכונים למדריכות</h2>
      {actor.manager ? <CommunityResourceForm note key={announcement.version}>
        <input type="hidden" name="key" value="announcement" />
        <input type="hidden" name="version" value={announcement.version} />
        <label>עדכון למדריכות <textarea className="textarea" name="body" maxLength={6000} defaultValue={announcement.body} /></label>
      </CommunityResourceForm> : <p className="community-resource-text">{announcement.body}</p>}
    </section>}
    {recommendation && <section className="section">
      <h2>המלצות כלליות ליד 2</h2>
      <CommunityResourceForm note key={recommendation.version}>
        <input type="hidden" name="key" value="second-hand" />
        <input type="hidden" name="version" value={recommendation.version} />
        <label>המלצות שמופיעות בראש עמוד יד 2 <textarea className="textarea" name="body" maxLength={6000} defaultValue={recommendation.body} /></label>
      </CommunityResourceForm>
      {actor.manager && recommendation.pending && <form action={approveResourceNote}>
        <input type="hidden" name="version" value={recommendation.version} />
        <button className="btn">אישור ההמלצות</button>
      </form>}
    </section>}
    <p>משאבים ועדכונים מופיעים מיד באתר ונשלחים לבדיקה בדיעבד.</p>
    <details className="section"><summary>הוספת קבוצת וואטסאפ</summary>{resourceForm("whatsapp")}</details>
    <details className="section"><summary>הוספת משאב יד 2</summary>{resourceForm("second-hand")}</details>
    <h2>{actor.manager ? "משאבים לבדיקה ולעריכה" : "משאבים שאפשר לערוך"}</h2>
    {rows.map((row) => <section className="section" key={row.id}>
      <details>
        <summary>{row.title}{row.hidden ? " (מוסתר)" : row.pending ? " (ממתין לבדיקה)" : ""}</summary>
        <p>{row.kind === "whatsapp" ? "קבוצת וואטסאפ" : row.community ? "יד 2 · תרומה לקהילה" : "יד 2"}</p>
        {row.owner_id && <p>נוסף על ידי {educators.data!.find((person) => person.owner_id === row.owner_id)?.full_name || "צוות האתר"}</p>}
        {resourceForm(row.kind, row)}
      </details>
      {actor.manager && <form action={reviewResource} className="toolbar">
        <input type="hidden" name="id" value={row.id} />
        <input type="hidden" name="version" value={row.version} />
        {row.pending && <button className="btn" name="action" value="approve">אישור</button>}
        <button className="btn" name="action" value={row.hidden ? "show" : "hide"}>{row.hidden ? "הצגה באתר" : "הסתרה"}</button>
      </form>}
    </section>)}
    {history?.data?.length ? <details className="section">
      <summary>גרסאות קודמות</summary>
      {history.data.map((entry) => <details key={entry.id} className="section">
        <summary>{entry.snapshot.title || (entry.snapshot.key === "announcement" ? "עדכון למדריכות" : "המלצות יד 2")} · {new Date(entry.created_at).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}</summary>
        <p className="community-resource-text">{entry.snapshot.description ?? entry.snapshot.body}</p>
        {entry.snapshot.destination && <p dir="ltr">{entry.snapshot.destination}</p>}
        <form action={restoreResourceVersion}>
          <input type="hidden" name="historyId" value={entry.id} />
          <button className="btn">שחזור התוכן מהגרסה הזו</button>
        </form>
      </details>)}
    </details> : null}
  </main>;
}
