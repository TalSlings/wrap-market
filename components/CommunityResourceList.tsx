import { publicResources, stableResources } from "@/lib/community-resources";

type Resource = Awaited<ReturnType<typeof publicResources>>[number];

export default function CommunityResourceList({ items, fromProfile }: { items: Resource[]; fromProfile?: string }) {
  const sections = new Map<string, { name: string | null; items: Resource[] }>();
  for (const item of items) {
    const name = item.network?.trim() || null;
    const key = name ? `network:${name.toLowerCase()}` : item.id;
    const section = sections.get(key) ?? { name, items: [] as Resource[] };
    section.items.push(item);
    sections.set(key, section);
  }
  return <div className="community-resource-list">
    {stableResources([...sections.entries()], ([key]) => key).map(([key, section]) => (
      <section key={key} className={section.name ? "community-resource-network" : undefined}>
        {section.name && <h2>{section.name}</h2>}
        {section.items.sort((a, b) =>
          (a.network_position ?? Infinity) - (b.network_position ?? Infinity) || 0,
        ).map((item) => {
          const summary = item.description?.trim().replace(/\s+/g, " ") ?? "";
          const hasMore = summary.length > 140 || (item.description?.trim().split(/\r?\n/).length ?? 0) > 3;
          const preview = summary.length > 140 ? summary.slice(0, 141).replace(/\s+\S*$/, "") + "…" : summary;
          return <article className="section community-resource-card" key={item.id} id={`resource-${item.id}`}>
          {item.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={item.kind === "whatsapp" ? "community-group-image" : undefined} src={item.image_url} alt="" width={88} height={88} loading="lazy" referrerPolicy="no-referrer" />
          )}
          <div>
            {section.name ? <h3>{item.title}</h3> : <h2>{item.title}</h2>}
            {summary && <p style={{ overflowWrap: "anywhere" }}>{hasMore ? preview : item.description}</p>}
            {item.whatsappInvite
              ? <form action={`/resources/open/${item.id}`} method="post">
                  <button className="btn" type="submit">הצטרפות לקבוצה</button>
                </form>
              : <a className="btn" href={`/resources/open/${item.id}${fromProfile ? `?profile=${fromProfile}` : ""}`}>פתיחת הקישור</a>}
            {hasMore && <details>
              <summary>המשך קריאה</summary>
              <p style={{ overflowWrap: "anywhere" }}>{item.description}</p>
            </details>}
          </div>
        </article>;
        })}
      </section>
    ))}
  </div>;
}
