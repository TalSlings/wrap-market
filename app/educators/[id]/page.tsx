import { educatorPath, findEducatorByPath } from "@/lib/educator-paths";
import Link from "next/link";
import CommunityResourceList from "@/components/CommunityResourceList";
import { publicResources, resourceActor } from "@/lib/community-resources";
import EducatorFloatingContact from "@/components/EducatorFloatingContact";
import { primaryEducatorContact } from "@/lib/educator-primary-contact";
import EducatorExperienceForm from "@/components/EducatorExperienceForm";
import { publishedExperiences } from "@/lib/educator-feedback";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import EducatorBackLink from "@/components/EducatorBackLink";
import { PawnAvatar } from "@/components/PawnAvatar";
import EducatorContactActions from "@/components/EducatorContactActions";
import { pawnAvatarForSeed } from "@/lib/pawnAvatarSeed";
import { educatorLead, emailLink, formatServiceAreas,
  getDirectoryData, hasMeaningfulText, safeWebUrl } from "@/lib/educators";
import { ksharimPageMetadata } from "@/lib/siteMetadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id: routeId } = await params;
  const { educators } = await getDirectoryData();
  const educator = findEducatorByPath(educators, routeId);
  if (!educator) {
    return {
      title: { absolute: "מדריכה לא נמצאה | קשרים" },
      robots: { index: false, follow: false },
    };
  }
  const title = `${educator.full_name} — מדריכת נשיאת תינוקות`;
  const description = educatorLead(educator, 155) ||
    `הפרופיל המקצועי של ${educator.full_name}, מדריכת נשיאת תינוקות.`;
  return {
    ...ksharimPageMetadata({
      title,
      description,
      url: encodeURI(educatorPath(educator)),
      image: safeWebUrl(educator.photo_url),
    }),
    robots: { index: false, follow: false },
  };
}

function Detail({ title, text }: { title: string; text: string | null }) {
  if (!hasMeaningfulText(text)) return null;
  return <div className="educator-detail-section"><h4>{title}</h4><p>{text}</p></div>;
}

function digitalLabel(fallback:string,url:string|null) {
  if (!url) return fallback;
  try {
    const host=new URL(url).hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "YouTube";
    if (host.includes("tiktok.com")) return "TikTok";
    if (host.includes("whatsapp.com") || host.includes("wa.me")) return "WhatsApp";
  } catch { return fallback; }
  return fallback;
}

export default async function EducatorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: routeId } = await params;
  const { educators, regions, subregions } = await getDirectoryData();
  const educator = findEducatorByPath(educators, routeId);
  if (!educator) notFound();
  const { id } = educator;
  const client = await createClient();
  const [experiences, primaryContact, groups, secondHand, shelf] = await Promise.all([
    publishedExperiences(id), primaryEducatorContact(id),
    publicResources("whatsapp", id).catch(() => []),
    publicResources("second-hand", id).catch(() => []),
    client.rpc("get_educator_shelf_link", { p_educator_id: id }).maybeSingle<{ seller_id: string }>(),
  ]);
  const showResources = (groups.length > 0 || secondHand.length > 0) &&
    (process.env.PUBLIC_EDUCATOR_GROUPS === "true" || Boolean(await resourceActor()));
  const signedIn = experiences ? Boolean((await client.auth.getUser()).data.user) : false;
  const photo = safeWebUrl(educator.photo_url);
  const email = emailLink(educator.contact_email);
  const fullAreas = formatServiceAreas(educator, regions, subregions);
  const intro = hasMeaningfulText(educator.card_intro) ? educator.card_intro : null;
  const linkCandidates:Array<[string,string|null]> = [
    ["אתר", educator.website_url], ["Instagram", educator.instagram_url],
    ["Facebook", educator.facebook_url], ["רשת חברתית נוספת", educator.other_social_url],
  ];
  const links = linkCandidates.map(([label,rawUrl]) => ({label:digitalLabel(label,rawUrl),url:safeWebUrl(rawUrl)}))
    .filter((entry)=>entry.url);
  const hasProfessional = [educator.training, educator.related_professions,
    educator.additional_professions, educator.volunteer_work].some(hasMeaningfulText);
  const hasStory = [educator.about,educator.teaching_approach].some(hasMeaningfulText);
  const hasPractical = Boolean(fullAreas) || [educator.reception_place, educator.reception_notes, educator.region_notes,
    educator.availability_notes, educator.online_notes].some(hasMeaningfulText) ||
    educator.online_status !== "no";

  const hasDetails = hasPractical || hasProfessional || links.length > 0;

  return <main className="page educator-profile">
    {(hasDetails || experiences) && <nav className="educator-profile-nav" aria-label="ניווט בכרטיס המדריכה">
      <a href="#overview">היכרות</a>
      {hasDetails && <a href="#details">פרטים נוספים</a>}
      {experiences && <a href="#experiences">חוויות מהדרכות</a>}
    </nav>}
    <EducatorBackLink className="educator-back-top" />

    <div id="overview" tabIndex={-1}>
      <section className={`educator-profile-hero${educator.status === "paused" ? " educator-paused" : ""}`}>
        <div className="educator-profile-media">
          {photo?.startsWith("/") ? (
            <Image src={photo} className="educator-profile-photo" alt="" width={480} height={480}
              sizes="(max-width: 700px) 30vw, 260px" priority />
          ) : photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} className="educator-profile-photo" alt="" />
          ) : <PawnAvatar avatarKey={pawnAvatarForSeed(educator.id)} size={170} decorative />}
        </div>
        <div className="educator-profile-identity">
          <p className="educator-profile-kicker">מדריכת נשיאה</p>
          <h1>{educator.full_name}</h1>
          {educator.brand_name && <p className="educator-brand">{educator.brand_name}</p>}
          {educator.status === "paused" && <p className="educator-paused-label">לא מקבלת קהל כרגע</p>}
        </div>
        <div className="educator-profile-summary">
          {intro && <p className="educator-profile-intro">{intro}</p>}
          <EducatorContactActions educatorId={educator.id} educatorName={educator.full_name} email={email} compact highlightWhatsApp={false} />
          {shelf.data && <p><Link className="btn" href={`/seller/${shelf.data.seller_id}`}>למדף שלי בשוק הארוגים</Link></p>}
        </div>
      </section>

      {hasStory && <section className="educator-profile-section educator-story-section">
        <div className="educator-section-heading"><div><h2>קצת עליי</h2></div></div>
        {hasMeaningfulText(educator.about) && <div className="educator-story-block"><p>{educator.about}</p></div>}
        {hasMeaningfulText(educator.teaching_approach) && <div className="educator-story-block educator-approach-block">
          <h3>הגישה שלי בהדרכה ובנשיאה</h3><p>{educator.teaching_approach}</p>
        </div>}
      </section>}
    </div>

    {hasDetails && <section id="details" tabIndex={-1} aria-labelledby="educator-details-heading">
      <h2 id="educator-details-heading">פרטים נוספים</h2>
      {hasProfessional && <section className="educator-profile-section educator-professional-section">
        <div className="educator-section-heading">
          <svg className="educator-section-icon" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M2.5 8 12 3l9.5 5L12 13 2.5 8Z"/><path d="M6 10.2v4.4c2.7 2 9.3 2 12 0v-4.4M21.5 8v6"/>
          </svg>
          <div><p>ידע וניסיון</p><h3>הרקע המקצועי שלי</h3></div>
        </div>
        <div className="educator-professional-details">
          <Detail title="הכשרה" text={educator.training} />
          <Detail title="מקצועות משיקים" text={educator.related_professions} />
          <Detail title="מקצועות נוספים" text={educator.additional_professions} />
          <Detail title="פעילות התנדבותית" text={educator.volunteer_work} />
        </div>
      </section>}
      {links.length > 0 && <section className="educator-profile-section educator-digital-links">
        <div className="educator-section-heading"><div><p>להכיר דרך התוכן</p><h3>ברשתות ובאתר</h3></div></div>
        <div className="educator-contact-links">{links.map(({label,url}) =>
          <a className="btn" href={url!} key={label} target="_blank" rel="noopener noreferrer">
            {label}<span aria-hidden="true"> ↗</span>
          </a>)}
        </div>
      </section>}
      {hasPractical && <section className="educator-profile-section educator-practical">
        <div className="educator-section-heading"><div><p>לפני שפונות</p><h3>מידע שימושי</h3></div></div>
        <div className="educator-practical-grid">
          {fullAreas && <div><h4>אזורי שירות</h4><p>{fullAreas}</p></div>}
          {hasMeaningfulText(educator.reception_place) && <div><h4>איפה אפשר להגיע אליי?</h4><p>{educator.reception_place}</p></div>}
          {hasMeaningfulText(educator.reception_notes) && <div><h4>פרטים נוספים על מקום הקבלה</h4><p>{educator.reception_notes}</p></div>}
          {hasMeaningfulText(educator.region_notes) && <div><h4>פרטים נוספים על אזורי השירות</h4><p>{educator.region_notes}</p></div>}
          {educator.online_status === "yes" && <div><h4>פגישה אונליין</h4><p>מקבלת אונליין</p></div>}
          {educator.online_status === "special" && <div><h4>פגישה אונליין</h4><p>מקבלת אונליין במקרים מיוחדים</p></div>}
          {hasMeaningfulText(educator.online_notes) && <div><h4>עוד על פגישה אונליין</h4><p>{educator.online_notes}</p></div>}
          {hasMeaningfulText(educator.availability_notes) && <div><h4>זמינות</h4><p>{educator.availability_notes}</p></div>}
        </div>
      </section>}
    </section>}

    <section id="educator-contact" tabIndex={-1} className="educator-bottom-contact">
      <h2>רוצה לדבר עם {educator.full_name}?</h2>
      <EducatorContactActions educatorId={educator.id} educatorName={educator.full_name} email={email} highlightWhatsApp={false} />
    </section>
    {experiences && <section id="experiences" tabIndex={-1} className="educator-profile-section" aria-labelledby="educator-experiences">
      <h2 id="educator-experiences">חוויות מהדרכות</h2>
      {experiences.map(({ id, body }) => <blockquote className="educator-experience-text" key={id}>{body}</blockquote>)}
      <EducatorExperienceForm educatorId={id} signedIn={signedIn} />
    </section>}
    {showResources && groups.length > 0 && <section className="educator-profile-section">
      <h2>קבוצות וואטסאפ</h2>
      <CommunityResourceList items={groups} fromProfile={id} />
    </section>}
    {showResources && secondHand.length > 0 && <section className="educator-profile-section">
      <h2>משאבים לקניית יד 2</h2>
      <CommunityResourceList items={secondHand} fromProfile={id} />
    </section>}
    <EducatorBackLink className="educator-back-bottom" />
    <EducatorFloatingContact {...primaryContact} />
  </main>;
}
