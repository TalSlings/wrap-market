import Link from "next/link";
import { notFound } from "next/navigation";
import EducatorPrivateFeedbackForm from "@/components/EducatorPrivateFeedbackForm";
import { feedbackConfig, TAL_EDUCATOR_ID } from "@/lib/educator-feedback";
import { getDirectoryData } from "@/lib/educators";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "פנייה פרטית אחרי הדרכה | קשרים",
  robots: { index: false, follow: false },
};

export default async function PrivateFeedbackPage({ searchParams }: {
  searchParams: Promise<{ educator?: string }>;
}) {
  const config = feedbackConfig();
  if (!config) notFound();
  const { educator } = await searchParams;
  const { educators } = await getDirectoryData();
  const initial = educators.find(({ id }) => id === educator);
  const alternate = config.alternate;
  return <main className="page educator-feedback-page">
    <Link href={initial ? `/educators/${initial.id}` : "/educators"}>חזרה ל{initial ? "כרטיס המדריכה" : "רשימת המדריכות"}</Link>
    <h1>פנייה פרטית אחרי הדרכה</h1>
    <p>יצאתם מהדרכה כועסים או מאוכזבים? ספרו לנו מה קרה. אכפת לנו לשמוע איך היה לכם ולהבין מה אפשר לעשות בהמשך.</p>
    <EducatorPrivateFeedbackForm initialEducator={initial?.id || ""} talId={TAL_EDUCATOR_ID}
      educators={educators.map(({ id, full_name }) => ({ id, full_name }))}
      alternate={alternate && { name: alternate.name, relation: alternate.relation, educatorId: alternate.educatorId }} />
  </main>;
}
