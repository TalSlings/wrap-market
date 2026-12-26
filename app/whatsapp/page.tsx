import Link from "next/link";
import CommunityResourceList from "@/components/CommunityResourceList";
import { publicResources } from "@/lib/community-resources";

export const dynamic = "force-dynamic";
export const metadata = { title: "קבוצות וואטסאפ", robots: { index: false, follow: false } };

export default async function WhatsAppGroupsPage() {
  const items = await publicResources("whatsapp");
  return <main className="page">
    <h1>קבוצות וואטסאפ</h1>
    {!!items.length && <p>כדי לצמצם ספאם ובוטים, קישורי ההצטרפות נפתחים אחרי התחברות לאתר.</p>}
    {items.length ? <CommunityResourceList items={items} /> : <p>עדיין לא נוספו קבוצות.</p>}
    <p>קבוצות וואטסאפ לקנייה ומכירה של מנשאים מופיעות בעמוד <Link href="/second-hand">איפה לקנות יד 2</Link>.</p>
  </main>;
}
