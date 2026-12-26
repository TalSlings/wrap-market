import Link from "next/link";
import CommunityResourceList from "@/components/CommunityResourceList";
import { publicResources } from "@/lib/community-resources";

export const dynamic = "force-dynamic";
export const metadata = { title: "קבוצות וואטסאפ", robots: { index: false, follow: false } };

export default async function WhatsAppGroupsPage() {
  const items = await publicResources("whatsapp");
  return <main className="page">
    <h1>קבוצות וואטסאפ</h1>
    {items.length ? <CommunityResourceList items={items} /> : <p>עדיין לא נוספו קבוצות.</p>}
    <section className="whatsapp-second-hand-callout" aria-labelledby="whatsapp-second-hand-heading">
      <div>
        <h2 id="whatsapp-second-hand-heading">מחפשים מנשא יד שנייה?</h2>
        <p>ריכזנו לכם קבוצות וואטסאפ לקנייה ומכירה של מנשאים, ועוד מקומות שכדאי לחפש בהם.</p>
      </div>
      <Link className="btn primary" href="/second-hand">איפה לקנות יד 2 <span aria-hidden="true">←</span></Link>
    </section>
  </main>;
}
