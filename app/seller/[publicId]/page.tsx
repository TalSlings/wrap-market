import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SIZES, labelOf } from "@/lib/constants";
import ShareShelfButton from "@/components/ShareShelfButton";
import { FeatureBadge, WovenCorner } from "@/components/DesignMotifs";
import type { Metadata } from "next";
import { PawnAvatar } from "@/components/PawnAvatar";
import { marketPageMetadata } from "@/lib/siteMetadata";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ publicId: string }>;
}): Promise<Metadata> {
  const { publicId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_seller_identity", {
    p_public_seller_id: publicId,
  });
  const displayName = data?.[0]?.display_name;
  const title = displayName
    ? `רק ארוגים (וטבעות) — המדף של ${displayName}`
    : "רק ארוגים (וטבעות) — מדף אישי";
  const description = "מנשאים ארוגים ומנשאי טבעות למכירה במדף המוכרת.";

  return {
    ...marketPageMetadata({
      title,
      description,
      url: `/seller/${publicId}`,
      image: `/seller/${publicId}/opengraph-image`,
    }),
    robots: { index: false, follow: true },
  };
}

export default async function SellerPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const s = await createClient();

  const [
    { data: profileRows },
    { data: idRows },
    { data: identityRows },
  ] =
    await Promise.all([
      s.rpc("get_public_seller_profile", {
        p_public_seller_id: publicId,
      }),
      s.rpc("get_public_seller_listing_ids", {
        p_public_seller_id: publicId,
      }),
      s.rpc("get_public_seller_identity", {
        p_public_seller_id: publicId,
      }),
    ]);

  const profile = profileRows?.[0];
  const identity = identityRows?.[0] || null;

  if (!profile) {
    notFound();
  }

  const { data: educator } = await s.rpc("get_educator_shelf_link", { p_seller_id: publicId })
    .maybeSingle<{ educator_id: string }>();

  const ids = (idRows || []).map(
    (x: any) => x.listing_id
  );

  let listings: any[] = [];

  if (ids.length > 0) {
    const { data } = await s
      .from("listings")
      .select(
        `id,design,model,price,size,shipping_available,status,material_composition_unknown,
        manufacturer:manufacturers(name),
        materials:listing_materials(material:materials(id,name,easycare)),
        images:listing_images(storage_path,image_type,position)`
      )
      .in("id", ids)
      .in("status", ["active", "incomplete"]);

    listings = data || [];
  }

  const order = new Map<string, number>(
    ids.map(
      (id: string, i: number) =>
        [id, i] as [string, number]
    )
  );

  listings.sort(
    (a, b) =>
      (order.get(String(a.id)) ?? 9999) -
      (order.get(String(b.id)) ?? 9999)
  );

  const enriched: any[] = [];

  for (const l of listings) {
    const image = (l.images || [])
      .filter((x: any) => x.image_type === "listing")
      .sort(
        (a: any, b: any) =>
          Number(a.position || 0) -
          Number(b.position || 0)
      )[0];

    let image_url: string | null = null;

    if (image) {
      const { data } = await s.storage
        .from("listing-images")
        .createSignedUrl(
          image.storage_path,
          3600
        );

      image_url = data?.signedUrl || null;
    }

    enriched.push({
      ...l,
      image_url,
    });
  }

  const displayName = identity?.display_name || profile.display_name || "";
  const profileImageUrl = identity?.profile_image_path
    ? s.storage
        .from("profile-images")
        .getPublicUrl(identity.profile_image_path).data.publicUrl
    : null;

  const title = displayName
    ? `המדף של ${displayName}`
    : "מדף המנשאים";

  return (
    <main className="page">
      <div className="section">
        <div
          className="toolbar"
          style={{
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <div className="seller-profile-heading">
            {profileImageUrl ? (
              <img
                className="profile-avatar-image"
                src={profileImageUrl}
                alt="תמונת הפרופיל של המוכרת"
                width={88}
                height={88}
              />
            ) : (
              <PawnAvatar
                avatarKey={identity?.avatar_key || "pawn-01"}
                size={88}
              />
            )}
            <div>
              <h1>{title}</h1>
              {educator && <Link className="btn" href={`/educators/${educator.educator_id}`}>
                יד שנייה ממדריכה · לכרטיס המדריכה
              </Link>}
              <div className="muted">
                {profile.active_listing_count}{" "}
                {Number(profile.active_listing_count) === 1
                  ? "מנשא למכירה"
                  : "מנשאים למכירה"}
              </div>
            </div>
          </div>

          <ShareShelfButton />
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="section muted">
          אין כרגע מודעות פעילות במדף הזה.
        </div>
      ) : (
        <div className="grid-mode">
          {enriched.map((l: any) => (
            <Link
              key={l.id}
              className="listing"
              href={`/listing/${l.id}`}
            >
              <WovenCorner />
              {l.image_url ? (
                <img
                  className="listing-img"
                  src={l.image_url}
                  alt=""
                />
              ) : (
                <div
                  className="listing-img"
                  role="img"
                  aria-label="אין תמונה"
                  style={{
                    position: "relative",
                    background: "#e5e5e5",
                    overflow: "hidden",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      width: "140%",
                      height: 2,
                      background: "#555",
                      top: "50%",
                      left: "-20%",
                      transform: "rotate(-32deg)",
                    }}
                  />
                </div>
              )}

              {l.status === "incomplete" && (
                <span className="badge">
                  מודעה חלקית
                </span>
              )}

              <div className="listing-body">
                {l.manufacturer?.name && (
                  <div className="brand">
                    {l.manufacturer.name}
                  </div>
                )}

                {l.design && (
                  <div className="design">
                    {l.design}
                  </div>
                )}

                {l.model && (
                  <div className="model">
                    {l.model}
                  </div>
                )}

                {(l.size || Number(l.price) > 0) && (
                  <div className="meta">
                    {l.size && labelOf(SIZES, l.size)}
                    {l.size && Number(l.price) > 0 ? " · " : ""}
                    {Number(l.price) > 0 ? `${l.price} ₪` : ""}
                  </div>
                )}

                <div className="icons">
                  <span className="shipping-feature">
                    {l.shipping_available && (
                      <FeatureBadge type="shipping" />
                    )}
                  </span>
                  <span className="material-features">
                    {(l.materials || []).length > 0 &&
                      (l.materials || []).every(
                        (m: any) => m.material?.easycare
                      ) && (
                      <FeatureBadge type="easycare" />
                    )}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
