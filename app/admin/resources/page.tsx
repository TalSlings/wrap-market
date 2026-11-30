import Link from "next/link";
import { redirect } from "next/navigation";
import EducatorDashboardNav from "@/components/EducatorDashboardNav";
import ResourceNetworkField from "@/components/ResourceNetworkField";
import CommunityResourceForm from "@/components/CommunityResourceForm";
import { resourceActor, resourceDb } from "@/lib/community-resources";
import { approveResourceNote, restoreResourceVersion, reviewResource } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "קבוצות ומשאבים", robots: { index: false, follow: false } };

type Resource = {
  id: string; kind: string; title: string; description: string; image_url: string | null;
  destination: string; network: string | null; network_position: number | null; profile_id: string | null; editor_ids: string[];
  community: boolean; version: number; owner_id: string | null; pending: boolean; hidden: boolean;
};

export default async function ResourcesDashboard() {
  const actor = await resourceActor();
  if (!actor) redirect("/admin");
  const db = resourceDb();
  const [resources, educators, notes, history] = await Promise.all([
    db.from("community_resources").select("*").returns<Resource[]>(),
    db.rpc("resource_educator_accounts").order("full_name"),
    db.from("community_resource_notes").select("*"),
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .order("id", { ascending: false }).limit(30) : null,
  ]);
  if (resources.error || educators.error || notes.error) throw new Error("Resources workspace unavailable");
  const recommendation = notes.data.find((note) => note.key === "second-hand");
  const networks = [...new Map(resources.data
    .filter((row) => row.kind === "whatsapp" && row.network && (!row.hidden || actor.manager || row.owner_id === actor.id))
    .map((row) => [row.network!.toLowerCase(), row.network!] as const)).values()]
    .sort((a, b) => a.localeCompare(b, "he"));
  const rows = resources.data.filter((row) =>
    actor.manager || row.owner_id === actor.id || row.editor_ids.includes(actor.id) || row.community,
  ).sort((a, b) => Number(b.pending) - Number(a.pending) || a.title.localeCompare(b.title, "he"));

  const { manager, id: actorId } = actor;
  const accounts = educators.data as { owner_id: string; full_name: string }[];

  function resourceForm(kind: string, resource?: Resource) {
    const manages = !resource || manager || resource.owner_id === actorId;
    const mine = !resource || resource.owner_id === actorId;
    const currentOwner = resource ? resource.owner_id || "" : actorId;
    const ownerListed = accounts.some((account) => account.owner_id === currentOwner);
    return <CommunityResourceForm key={resource?.version} cropImage={kind === "whatsapp"}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={resource?.id || ""} />
      <input type="hidden" name="version" value={resource?.version || 0} />
      <label>שם <input className="input" name="title" required maxLength={120} defaultValue={resource?.title} /></label>
      <label>תיאור <textarea className="textarea" name="description" maxLength={2500} defaultValue={resource?.description} /></label>
      <label>{kind === "whatsapp" ? "קישור הזמנה לוואטסאפ" : "קישור למשאב"} <input className="input" name="destination" type="url" required dir="ltr" defaultValue={resource?.destination} /></label>
      {kind !== "whatsapp" && <label>העלאת תמונה (רשות) <input name="imageFile" type="file" accept="image/*" /></label>}
      {kind === "whatsapp" && <>
        <ResourceNetworkField current={resource?.network || ""} networks={networks} />
        <label>מיקום בתוך הרשת (רשות)
          <input className="input" name="networkPosition" type="number" min={1} max={9999} step={1}
            defaultValue={resource?.network_position ?? ""} />
        </label>
        <p className="muted">1 מופיע ראשון, 2 אחריו וכן הלאה. קבוצות בלי מספר יופיעו אחריהן. אפשר להשאיר את השדה ריק לקבוצה עצמאית.</p>
        {mine && actor?.profileId && <label><input type="checkbox" name="onProfile" defaultChecked={Boolean(resource?.profile_id)} /> הציגי את הקבוצה בכרטיס המדריכה שלי</label>}
      </>}
      {manages && kind === "second-hand" && <label><input type="checkbox" name="community" defaultChecked={resource?.community} /> תרומה לקהילה. כל המדריכות יכולות לערוך</label>}
      {manages && <label>בעלת המשאב
        <select className="select" name="owner" required defaultValue={ownerListed ? currentOwner : ""}>
          {!ownerListed && <option value="">בחרי בעלת משאב</option>}
          {accounts.map((person) => <option key={person.owner_id} value={person.owner_id}>{person.full_name}</option>)}
        </select>
      </label>}
      {manages && <p className="muted">בעלת המשאב יכולה לנהל את הרשאות העריכה ולהציג קבוצת וואטסאפ בכרטיס שלה, אם יש לה כרטיס. העברת בעלות מסירה את הקבוצה מהכרטיס הקודם. עורכות נוספות יכולות לעדכן את פרטי המשאב.</p>}
      {manages && <details>
        <summary>מדריכות נוספות שיכולות לערוך</summary>
        {accounts.filter((person) => person.owner_id !== (resource?.owner_id ?? actor?.id)).map((person) => (
          <div key={person.owner_id}><label><input type="checkbox" name="editors" value={person.owner_id}
            defaultChecked={resource?.editor_ids.includes(person.owner_id)} /> {person.full_name}</label></div>
        ))}
      </details>}
    </CommunityResourceForm>;
  }

  return <main className="page">
    <EducatorDashboardNav current="/admin/resources" />
    <h1>קבוצות ומשאבים</h1>
    <p>זה מרחב משותף למדריכות קשרים. כאן אתן מוסיפות קבוצות ומשאבים, מעדכנות קישורים ותורמות ידע לכל קהילת הנשיאה.</p>
    <p><Link href="/whatsapp">קבוצות וואטסאפ באתר</Link> · <Link href="/second-hand">איפה לקנות יד 2 באתר</Link></p>
    {recommendation && <section className="section">
      <h2>המלצות כלליות ליד 2</h2>
      <p>יש לך הרשאה לערוך את ההמלצות כפי שהן מופיעות לכל המשתמשים באתר. זה תוכן משותף, אז כדאי לערוך בחוכמה ובשיקול דעת.</p>
      <details>
        <summary>עריכת ההמלצות</summary>
        <CommunityResourceForm note confirmPublicEdit key={recommendation.version}>
          <input type="hidden" name="key" value="second-hand" />
          <input type="hidden" name="version" value={recommendation.version} />
          <label>המלצות שמופיעות בראש עמוד יד 2 <textarea className="textarea" name="body" maxLength={6000} defaultValue={recommendation.body} /></label>
        </CommunityResourceForm>
      </details>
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
        {row.owner_id && <p>בעלת המשאב: {accounts.find((person) => person.owner_id === row.owner_id)?.full_name || "צוות האתר"}</p>}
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
