import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function markActivityRead(form: FormData) {
  "use server";
  const id = form.get("activity");
  if (typeof id !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return;
  const { data: activity } = await client.from("dashboard_educator_activity")
    .select("educator_id,kind").eq("id", id).maybeSingle();
  if (!activity) return;
  const { error } = await client.from("dashboard_activity_reads")
    .upsert({ activity_id: id, user_id: user.id }, { onConflict: "activity_id,user_id", ignoreDuplicates: true });
  if (error) throw new Error("Could not mark update as read");
  revalidatePath("/admin");
  if (form.get("next") === "card" && activity.kind === "submitted") {
    redirect(`/admin?tab=educators#educator-${activity.educator_id}`);
  }
}

const date = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

type Activity = { id: string; educator_id: string; educator_name: string; kind: string; created_at: string };

function ActivityMessage({ item, read = false }: { item: Activity; read?: boolean }) {
  return <article className="section">
    <p><strong>{item.educator_name}</strong> {item.kind === "submitted" ? "שלחה כרטיס לאישור." : "שויכה לכרטיס מדריכה קיים."}</p>
    <p className="muted"><time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time></p>
    {read ? item.kind === "submitted" && (
      <Link className="btn" href={`/admin?tab=educators#educator-${item.educator_id}`}>לכרטיס בניהול מדריכות</Link>
    ) : <form className="toolbar" action={markActivityRead}>
      <input type="hidden" name="activity" value={item.id} />
      {item.kind === "submitted" && <button className="btn" name="next" value="card">לכרטיס בניהול מדריכות</button>}
      <button className="btn">סימון כנקרא</button>
    </form>}
  </article>;
}

export default async function DashboardActivity() {
  const client = await createClient();
  const fields = "id,educator_id,educator_name,kind,created_at,dashboard_activity_reads!left(activity_id)";
  const [unread, history] = await Promise.all([
    client.from("dashboard_educator_activity").select(fields)
      .is("dashboard_activity_reads", null).order("created_at", { ascending: false }).limit(30),
    client.from("dashboard_educator_activity").select(fields)
      .not("dashboard_activity_reads", "is", null).order("created_at", { ascending: false }),
  ]);

  return <>
    {unread.error ? <p role="status">לא הצלחנו לטעון את העדכונים.</p> :
      unread.data.map((item) => <ActivityMessage key={item.id} item={item} />)}
    <details className="section">
      <summary className="btn">היסטוריית הודעות</summary>
      {history.error ? <p role="status">לא הצלחנו לטעון את ההיסטוריה.</p> : history.data.length
        ? history.data.map((item) => <ActivityMessage key={item.id} item={item} read />)
        : <p>אין עדיין הודעות שסומנו כנקראו.</p>}
    </details>
  </>;
}
