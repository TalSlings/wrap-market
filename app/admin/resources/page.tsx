import Link from "next/link";
import type { Metadata } from "next";
import { KSHARIM_NAME, KSHARIM_SHARE_IMAGE } from "@/lib/siteMetadata";
import { dashboardUser } from "@/lib/dashboard-auth";
import { redirect } from "next/navigation";
import ResourceNetworkField from "@/components/ResourceNetworkField";
import ResourceStatusActions from "@/components/ResourceStatusActions";
import CommunityResourceForm from "@/components/CommunityResourceForm";
import { resourceActor, resourceDb, resourceId } from "@/lib/community-resources";
import { approveResourceNote, restoreResourceVersion } from "./actions";

export const dynamic = "force-dynamic";
const previewTitle = "קשרים - ניהול קבוצות וואטסאפ ויד שנייה";
const previewDescription = "ניהול קבוצות וואטסאפ ומרחבי יד שנייה בלוח הבקרה למדריכות של קשרים.";

export const metadata: Metadata = {
  title: { absolute: previewTitle },
  description: previewDescription,
  alternates: { canonical: "/admin/resources" },
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: KSHARIM_NAME,
    title: previewTitle,
    description: previewDescription,
    url: "/admin/resources",
    images: [{ url: KSHARIM_SHARE_IMAGE, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: previewTitle,
    description: previewDescription,
    images: [KSHARIM_SHARE_IMAGE],
  },
};

type Resource = {
  id: string; kind: string; title: string; description: string; image_url: string | null;
  destination: string; network: string | null; network_position: number | null; display_profile_ids: string[]; editor_ids: string[];
  community: boolean; version: number; created_by: string | null; deleted_at: string | null; pending: boolean; hidden: boolean;
};

export default async function ResourcesDashboard({ searchParams }: {
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  const actor = await resourceActor();
  if (!actor) {
    const user = await dashboardUser();
    if (user) redirect("/admin");
    return <main className="page">
      <h1>ניהול קבוצות וואטסאפ ויד שנייה</h1>
      <Link className="btn primary" href="/login?next=%2Fadmin%2Fresources">התחברות ללוח הבקרה</Link>
    </main>;
  }
  const { edit } = await searchParams;
  const showEditor = typeof edit === "string" && (edit === "whatsapp" || edit === "second-hand" || resourceId.test(edit));
  const basePath = "/admin/resources";
  const db = resourceDb();
  const [resources, educators, notes, history, profiles, openingHistory] = await Promise.all([
    db.from("community_resources").select("*").returns<Resource[]>(),
    showEditor ? db.rpc("resource_educator_accounts").order("full_name") : null,
    db.from("community_resource_notes").select("key,body,version,pending").eq("key", "second-hand"),
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .order("id", { ascending: false }).limit(30) : null,
    showEditor ? db.from("educator_profiles").select("id,owner_id,full_name").eq("published", true).in("status", ["active", "paused"]) : null,
    actor.manager ? db.from("community_resource_history").select("id,snapshot,created_at")
      .eq("source", "community_resource_notes").eq("snapshot->>key", "second-hand")
      .order("id", { ascending: false }).limit(30) : null,
  ]);
  if (resources.error || educators?.error || notes.error || profiles?.error) throw new Error("Resources workspace unavailable");
  const resourceHistory = history?.data?.filter((entry) => entry.snapshot.key !== "second-hand") ?? [];
  const recommendation = notes.data.find((note) => note.key === "second-hand");
  const networks = [...new Map(resources.data
    .filter((row) => !row.deleted_at && row.network && (!row.hidden || actor.manager || row.editor_ids.includes(actor.id)))
    .map((row) => [row.network!.toLowerCase(), row.network!] as const)).values()]
    .sort((a, b) => a.localeCompare(b, "he"));
  const rows = resources.data.filter((row) =>
    !row.deleted_at && (actor.manager || row.editor_ids.includes(actor.id) || row.community || row.created_by === actor.id),
  ).sort((a, b) => Number(b.pending) - Number(a.pending) || a.title.localeCompare(b.title, "he"));

  const { manager, id: actorId } = actor;
  const accounts = (educators?.data ?? []) as { owner_id: string; full_name: string }[];

  const publicCards = profiles?.data ?? [];
  const accessRows = [
    ...accounts.map((account) => ({ accountId: account.owner_id, name: account.full_name,
      cardId: publicCards.find((card) => card.owner_id === account.owner_id)?.id ?? null })),
    ...publicCards.filter((card) => !accounts.some((account) => account.owner_id === card.owner_id))
      .map((card) => ({ accountId: null, name: card.full_name, cardId: card.id })),
  ].sort((a, b) => a.name.localeCompare(b.name, "he"));

  function resourceForm(kind: string, resource?: Resource) {
    const manages = !resource || manager || resource.editor_ids.includes(actorId);
    return <CommunityResourceForm key={resource?.version} cropImage roundImage={kind === "whatsapp"} shared={resource?.community} closePath={basePath} leadingFields={<>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={resource?.id || ""} />
      <input type="hidden" name="version" value={resource?.version || 0} />
      <label>{kind === "whatsapp" ? "שם הקבוצה" : "שם מרחב יד שנייה"} <input className="input" name="title" required maxLength={120} defaultValue={resource?.title} /></label>
      <label>{kind === "whatsapp" ? "תיאור הקבוצה" : "תיאור המרחב"} <textarea className="textarea" name="description" maxLength={2500} defaultValue={resource?.description} /></label>
      <label>{kind === "whatsapp" ? "קישור הזמנה לוואטסאפ" : "קישור למרחב"} <input className="input" name="destination" type="url" required dir="ltr" defaultValue={resource?.destination} /></label>
    </>}>
      <ResourceNetworkField current={resource?.network || ""} networks={networks}
        position={resource?.network_position ?? null} />
      {manages && kind === "second-hand" && <label><input type="checkbox" name="community" defaultChecked={resource?.community} /> תרומה לקהילה. כל המדריכות יכולות לערוך</label>}
      {manages && <details>
        <summary>מדריכות</summary>
        <p>{kind === "whatsapp"
          ? "כאן אפשר לסמן מי יכולה לעזור לכן לערוך את פרטי הקבוצה, ובכרטיס של מי הקבוצה תופיע באתר."
          : "כאן אפשר לסמן מי יכולה לעזור לכן לערוך את פרטי המרחב, ובכרטיס של מי המרחב יופיע באתר."}</p>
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

  function resourceRows(kind: "whatsapp" | "second-hand", shared = false) {
    return rows.filter((row) => row.kind === kind && row.community === shared).map((row) => <section className="section" key={row.id}>
      <h3>{row.title}{row.hidden ? " (מושהה)" : row.pending ? " (ממתין לבדיקה)" : ""}{row.community && <> · <strong>נתרם לקהילה</strong></>}</h3>
      {(manager || row.editor_ids.includes(actorId) || row.community) && (
        edit === row.id ? <>
          <Link href={basePath} scroll={false}>סגירת עריכה</Link>
          {row.community && <p>השינויים שתשמרי יוצגו לכל מי שגולש באתר.</p>}
          {resourceForm(row.kind, row)}
        </> : <Link className="btn" href={`${basePath}?edit=${row.id}`} scroll={false} prefetch={false}>עריכה</Link>
      )}
      <ResourceStatusActions title={row.title} id={row.id} version={row.version}
        manager={manager} pending={row.pending} paused={row.hidden}
        canDelete={manager || row.created_by === actorId || row.editor_ids.includes(actorId)} />
    </section>);
  }

  return <main className="page">
    <h1>קבוצות וואטסאפ ויד 2</h1>
    {([
      { kind: "whatsapp", title: "קבוצות וואטסאפ", href: "/whatsapp", link: "לעמוד קבוצות הוואטסאפ באתר", add: "הוספת קבוצת וואטסאפ" },
      { kind: "second-hand", title: "מרחבי יד שנייה", href: "/second-hand", link: "לעמוד ״איפה לקנות יד 2״ באתר", add: "הוספת מרחב יד שנייה" },
    ] as const).map(({ kind, title, href, link, add }) => <section key={kind} aria-labelledby={`${kind}-resources`}>
      <h2 id={`${kind}-resources`}>{title}</h2>
      <p><Link href={href}>{link}</Link></p>
      {kind === "second-hand" && rows.some((row) => row.kind === kind && row.community) && <section aria-labelledby="shared-second-hand">
        <h3 id="shared-second-hand">מרחבים שנתרמו לקהילה</h3>
        <p>כל מדריכה יכולה לערוך את המרחבים האלה. הם מופיעים כאן אצל כולן, גם אם מישהי אחרת הוסיפה אותם.</p>
        {resourceRows(kind, true)}
      </section>}
      {edit === kind ? <div className="section">
        <h3>{add}</h3>
        <Link href={basePath} scroll={false}>סגירת הטופס</Link>
        {resourceForm(kind)}
      </div> : <Link className="btn primary" href={`${basePath}?edit=${kind}`} scroll={false} prefetch={false}>
        <span aria-hidden="true">＋ </span>{add}
      </Link>}
      {resourceRows(kind)}
    </section>)}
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
      <p>זו פסקת המבוא לעמוד ״איפה לקנות יד 2״. היא משאב משותף, וכל המדריכות מוזמנות לערוך אותה כדי לעזור למי שמחפשים מנשא משומש למצוא נקודת התחלה. זה המקום להוסיף מקורות מומלצים לחיפוש שמתאימים להמלצה כללית בעמוד, כמו פייסבוק מרקטפלייס או אתר יד2.</p>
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
