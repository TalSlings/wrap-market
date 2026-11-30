import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function markActivityRead(form: FormData) {
  "use server";
  const id = form.get("activity");
  if (typeof id !== "string" || !/^[\da-f-]{36}$/i.test(id)) return;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return;
  const { error } = await client.from("dashboard_activity_reads")
    .upsert({ activity_id: id, user_id: user.id }, { onConflict: "activity_id,user_id", ignoreDuplicates: true });
  if (error) throw new Error("Could not mark update as read");
  revalidatePath("/admin");
}

const date = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

export default async function DashboardActivity() {
  const client = await createClient();
  const { data, error } = await client.from("dashboard_educator_activity")
    .select("id,educator_id,educator_name,kind,created_at,dashboard_activity_reads!left(activity_id)")
    .is("dashboard_activity_reads", null).order("created_at", { ascending: false }).limit(30);

  if (error) return <p role="status">לא הצלחנו לטעון את העדכונים.</p>;
  return data.map((item) => <article key={item.id} className="section">
    <p><strong>{item.educator_name}</strong> {item.kind === "submitted" ? "שלחה כרטיס לאישור." : "שויכה לכרטיס מדריכה קיים."}</p>
    <p className="muted"><time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time></p>
    <div className="toolbar">
      {item.kind === "submitted" && <Link className="btn" href={`/admin?tab=educators#educator-${item.educator_id}`}>לכרטיס בניהול מדריכות</Link>}
      <form action={markActivityRead}>
        <input type="hidden" name="activity" value={item.id} />
        <button className="btn">סימון כנקרא</button>
      </form>
    </div>
  </article>);
}
