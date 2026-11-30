import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { feedbackConfig } from "@/lib/educator-feedback";
import { createClient } from "@/lib/supabase/server";
import { moderateExperience } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "פניות וחוויות הדרכה | קשרים",
  robots: { index: false, follow: false },
};

type Summary = Record<"attempts" | "resumed" | "submitted" | "links" | "promotions" | "repeats", number>;

const statuses = { pending: "ממתינה לבדיקה", published: "מפורסמת", declined: "מוסתרת" };
const dateFormat = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeZone: "Asia/Jerusalem" });

export default async function EducatorFeedbackInbox() {
  const config = feedbackConfig();
  if (!config) notFound();
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/login?next=/admin/educator-feedback");
  const primary = user.id === config.primaryId;
  if (!primary && user.id !== config.alternate?.id) notFound();

  const [inbox, experiences, analytics] = await Promise.all([
    config.db.from("educator_private_feedback").select("id,educator_name,body,phone,created_at")
      .eq("recipient_id", user.id).order("created_at", { ascending: false }),
    primary ? config.db.from("educator_experiences").select("id,educator_id,body,status,created_at,educator_profiles(full_name)").returns<{ id: string; educator_id: string; body: string; status: keyof typeof statuses; educator_profiles: { full_name: string } | null }[]>()
      .order("created_at", { ascending: false }) : null,
    primary ? config.db.rpc("educator_experience_attempt_summary").maybeSingle<Summary>() : null,
  ]);

  return <main className="page educator-feedback-page">
    <Link href={primary ? "/admin" : "/educators"}>חזרה</Link>
    <h1>פניות אחרי הדרכה</h1>
    {inbox.error ? <p role="alert">לא הצלחנו לטעון את הפניות.</p> : inbox.data.length ? inbox.data.map((item) => (
      <article className="educator-profile-section" key={item.id}>
        <h2>{item.educator_name || "בלי לציין מדריכה"}</h2>
        <time dateTime={item.created_at}>{dateFormat.format(new Date(item.created_at))}</time>
        <p className="educator-experience-text">{item.body}</p>
        {item.phone && <p>מספר לחזרה בהודעה <bdi>{item.phone}</bdi></p>}
      </article>
    )) : <p>אין פניות בתיבה.</p>}
    {experiences && <section>
      <h2>חוויות מהדרכות</h2>
      {experiences.error ? <p role="alert">לא הצלחנו לטעון את החוויות.</p> : experiences.data.length ? experiences.data.map((item) => (
        <article className="educator-profile-section" key={item.id}>
          <h3><Link href={`/educators/${item.educator_id}`}>{item.educator_profiles?.full_name || "כרטיס המדריכה"}</Link></h3>
          <p>{statuses[item.status]}</p>
          <p className="educator-experience-text">{item.body}</p>
          <form action={moderateExperience}>
            <input type="hidden" name="id" value={item.id} />
            {item.status !== "published" && <button className="btn" name="status" value="published">פרסום</button>}
            {item.status !== "declined" && <button className="btn" name="status" value="declined">הסתרה</button>}
          </form>
        </article>
      )) : <p>אין חוויות בתיבה.</p>}
    </section>}
    {analytics?.data && <section>
      <h2>ניסיונות שליחה לפני התחברות ב־30 הימים האחרונים</h2>
      <dl>
        <dt>ניסיונות</dt><dd>{analytics.data.attempts}</dd>
        <dt>חזרו לטופס אחרי התחברות</dt><dd>{analytics.data.resumed}</dd>
        <dt>שלחו חוויה</dt><dd>{analytics.data.submitted}</dd>
        <dt>כללו קישור</dt><dd>{analytics.data.links}</dd>
        <dt>סומנו כפרסומת אפשרית</dt><dd>{analytics.data.promotions}</dd>
        <dt>כללו נוסח חוזר</dt><dd>{analytics.data.repeats}</dd>
      </dl>
    </section>}
  </main>;
}
