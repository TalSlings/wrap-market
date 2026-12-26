import Link from "next/link";
import { redirect } from "next/navigation";
import ResourceNetworkField from "@/components/ResourceNetworkField";
import ResourceStatusActions from "@/components/ResourceStatusActions";
import CommunityResourceForm from "@/components/CommunityResourceForm";
import { resourceActor, resourceDb } from "@/lib/community-resources";
import { approveResourceNote, restoreResourceVersion } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "קבוצות וואטסאפ ויד 2", robots: { index: false, follow: false } };

type Resource = {
  id: string; kind: string; title: string; description: string; image_url: string | null;
  destination: string; network: string | null; network_position: number | null; display_profile_ids: string[]; editor_ids: string[];
  community: boolean; version: number; created_by: string | null; deleted_at: string | null; pending: boolean; hidden: boolean;
};

export default async function ResourcesDashboard() {
  const actor = await resourceActor();
  if (!actor) redirect("/admin");
  const db = resourceDb();
  const [resources, educators, notes, history, profiles, openingHistory] = await Promise.all([
    db.from("community_resources").select("*").returns<Resource[]>(),
    db.rpc("resource_educator_accounts").order("full_name"),
    db.from("community_resource_notes").select("key,body,version,pending").eq("key", "second-hand"),
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .order("id", { ascending: false }).limit(30) : null,
    db.from("educator_profiles").select("id,owner_id,full_name").eq("published", true).in("status", ["active", "paused"]),
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .eq("source", "community_resource_notes").eq("snapshot->>key", "second-hand")
      .order("id", { ascending: false }).limit(30) : null,
  ]);
  if (resources.error || educators.error || notes.error || profiles.error) throw new Error("Resources workspace unavailable");
  const resourceHistory = history?.data?.filter((entry) => entry.snapshot.key !== "second-hand") ?? [];
  const recommendation = notes.data.find((note) => note.key === "second-hand");
  const networks = [...new Map(resources.data
    .filter((row) => !row.deleted_at && row.kind === "whatsapp" && row.network && (!row.hidden || actor.manager || row.editor_ids.includes(actor.id)))
    .map((row) => [row.network!.toLowerCase(), row.network!] as const)).values()]
    .sort((a, b) => a.localeCompare(b, "he"));
  const rows = resources.data.filter((row) =>
    !row.deleted_at && (actor.manager || row.editor_ids.includes(actor.id) || row.community || row.created_by === actor.id),
  ).sort((a, b) => Number(b.pending) - Number(a.pending) || a.title.localeCompare(b.title, "he"));

  const { manager, id: actorId } = actor;
  const accounts = educators.data as { owner_id: string; full_name: string }[];

  const publicCards = profiles.data;
  const accessRows = [
    ...accounts.map((account) => ({ accountId: account.owner_id, name: account.full_name,
      cardId: publicCards.find((card) => card.owner_id === account.owner_id)?.id ?? null })),
    ...publicCards.filter((card) => !accounts.some((account) => account.owner_id === card.owner_id))
      .map((card) => ({ accountId: null, name: card.full_name, cardId: card.id })),
  ].sort((a, b) => a.name.localeCompare(b.name, "he"));

  function resourceForm(kind: string, resource?: Resource) {
    const manages = !resource || manager || resource.editor_ids.includes(actorId);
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
      </>}
      {manages && kind === "second-hand" && <label><input type="checkbox" name="community" defaultChecked={resource?.community} /> תרומה לקהילה. כל המדריכות יכולות לערוך</label>}
      {manages && <details>
        <summary>הרשאות והצגה בכרטיסים</summary>
        <p>אפשר לסמן כמה מדריכות בכל עמודה. מי שמסומנת לעריכה יכולה לעדכן את הקישור והפרטים וגם לנהל את הטבלה. אפשר להציג משאב בכרטיס של מדריכה גם בלי לתת לה הרשאת עריכה.</p>
        <table className="resource-access-table">
          <thead><tr><th scope="col">מדריכה</th><th scope="col">יכולה לערוך</th><th scope="col">מוצג בכרטיס שלה</th></tr></thead>
          <tbody>{accessRows.map(({ accountId, cardId, name }) => <tr key={accountId ?? cardId}>
            <th scope="row">{name}</th>
            <td>{accountId ? <input type="checkbox" name="editors" value={accountId}
              aria-label={`הרשאת עריכה עבור ${name}`}
              defaultChecked={resource ? resource.editor_ids.includes(accountId) : accountId === actorId} /> : <span>אין חשבון</span>}</td>
            <td>{cardId ? <input type="checkbox" name="displayProfiles" value={cardId}
              aria-label={`הצגה בכרטיס של ${name}`}
              defaultChecked={resource?.display_profile_ids.includes(cardId)} /> : <span>אין כרטיס</span>}</td>
          </tr>)}</tbody>
        </table>
      </details>}
    </CommunityResourceForm>;
  }

  function resourceRows(kind: "whatsapp" | "second-hand") {
    return rows.filter((row) => row.kind === kind).map((row) => <section className="section" key={row.id}>
      <details>
        <summary>{row.title}{row.hidden ? " (מושהה)" : row.pending ? " (ממתין לבדיקה)" : ""}</summary>
        <p>{row.kind === "whatsapp" ? "קבוצת וואטסאפ" : row.community ? "יד 2 · תרומה לקהילה" : "יד 2"}</p>
        {(manager || row.editor_ids.includes(actorId) || row.community) && resourceForm(row.kind, row)}
      </details>
      <ResourceStatusActions title={row.title} id={row.id} version={row.version}
        manager={manager} pending={row.pending} paused={row.hidden}
        canDelete={manager || row.created_by === actorId || row.editor_ids.includes(actorId)} />
    </section>);
  }

  return <main className="page">
    <h1>קבוצות וואטסאפ ויד 2</h1>
    <section aria-labelledby="whatsapp-resources">
      <h2 id="whatsapp-resources">קבוצות וואטסאפ</h2>
      <p><Link href="/whatsapp">לעמוד קבוצות הוואטסאפ באתר</Link></p>
      <details>
        <summary className="btn primary"><span aria-hidden="true">＋ </span>הוספת קבוצת וואטסאפ</summary>
        <div className="section">{resourceForm("whatsapp")}</div>
      </details>
      {resourceRows("whatsapp")}
    </section>
    <section aria-labelledby="second-hand-resources">
      <h2 id="second-hand-resources">מרחבי יד שנייה</h2>
      <p><Link href="/second-hand">לעמוד ״איפה לקנות יד 2״ באתר</Link></p>
      <details className="section"><summary>הוספת מרחב יד שנייה</summary>{resourceForm("second-hand")}</details>
      {resourceRows("second-hand")}
    </section>
    {actor.manager && resources.data.some((row) => row.deleted_at) && <details className="section">
      <summary>משאבים שנמחקו</summary>
      {resources.data.filter((row) => row.deleted_at).map((row) => <div key={row.id}>
        <p>{row.title}</p>
        <ResourceStatusActions title={row.title} id={row.id} version={row.version} deleted />
      </div>)}
    </details>}
    {resourceHistory.length ? <details className="section">
      <summary>גרסאות קודמות</summary>
      {resourceHistory.map((entry) => <details key={entry.id} className="section">
        <summary>{entry.snapshot.title || (entry.snapshot.key === "announcement" ? "עדכון למדריכות" : "המלצות יד 2")} · {new Date(entry.created_at).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}</summary>
        <p className="community-resource-text">{entry.snapshot.description ?? entry.snapshot.body}</p>
        {entry.snapshot.destination && <p dir="ltr">{entry.snapshot.destination}</p>}
        <form action={restoreResourceVersion}>
          <input type="hidden" name="historyId" value={entry.id} />
          <button className="btn">שחזור התוכן מהגרסה הזו</button>
        </form>
      </details>)}
    </details> : null}
    {recommendation && <section className="section">
      <h2>פסקת הפתיחה של ״איפה לקנות יד 2״</h2>
      <p>הפסקה מופיעה בראש עמוד ״איפה לקנות יד 2״. היא נותנת למי שמחפשות מנשא משומש נקודת התחלה והמלצות כלליות לחיפוש.</p>
      <details>
        <summary>עריכת פסקת הפתיחה</summary>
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
      {openingHistory?.error && <p role="status">לא הצלחנו לטעון את היסטוריית הפסקה.</p>}
      {openingHistory?.data?.length ? <details>
        <summary>היסטוריית עריכות של פסקת הפתיחה</summary>
        {openingHistory.data.map((entry) => <details key={entry.id} className="section">
          <summary>{new Date(entry.created_at).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}</summary>
          <p className="community-resource-text">{entry.snapshot.body}</p>
          <CommunityResourceForm note confirmPublicEdit submitLabel="שחזור הפסקה הזו">
            <input type="hidden" name="key" value="second-hand" />
            <input type="hidden" name="version" value={recommendation.version} />
            <input type="hidden" name="body" value={entry.snapshot.body} />
          </CommunityResourceForm>
        </details>)}
      </details> : actor.manager && !openingHistory?.error ? <p className="muted">אין עדיין גרסאות קודמות לפסקה.</p> : null}
    </section>}
  </main>;
}
