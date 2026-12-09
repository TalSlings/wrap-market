import { getDirectoryData } from "@/lib/educators";
import { educatorPath } from "@/lib/educator-paths";
import InstructorAccessForm from "@/components/InstructorAccessForm";
import DashboardActivity from "./activity";
import { feedbackConfig, publishedExperiences } from "@/lib/educator-feedback";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import AdminClient, { type AdminTab } from "@/components/AdminClient";
import EducatorWorkspace from "@/components/EducatorWorkspace";
import { ksharimPageMetadata } from "@/lib/siteMetadata";

export const dynamic = "force-dynamic";
export const metadata:Metadata={
  ...ksharimPageMetadata({
    title:"קשרים — אזור ניהול",
    description:"אזור הניהול והמדריכות של קשרים.",
    url:"/admin",
  }),
  robots:{index:false,follow:false},
};

export default async function AdminPage({
  searchParams,
}: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const s=await createClient();
  const {data:{user}}=await s.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const {tab}=await searchParams;


  const [contextResult,workspaceResult,regionsResult,subregionsResult,legacyAdminResult]=await Promise.all([
    s.rpc("get_my_dashboard_context"),
    s.rpc("get_my_educator_workspace"),
    s.from("regions").select("id,name,sort_order,active").eq("active",true).order("sort_order"),
    s.from("subregions").select("id,name,region_id,sort_order,active").eq("active",true).order("sort_order"),
    s.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle(),
  ]);
  const context=(contextResult.data || {}) as any;
  const profile=(workspaceResult.data || null) as any;
  const isManager=Boolean(context.is_manager || legacyAdminResult.data);
  const canManageResources = isManager || context.is_instructor === true || profile?.review_status === "approved";
  const feedback = feedbackConfig();
  if (!canManageResources && !profile) {
    if (user.id === feedback?.primaryId || user.id === feedback?.alternate?.id) redirect("/admin/educator-feedback");
    redirect("/account");
  }

  const aliases: Record<string, AdminTab> = { manufacturers: "catalog", materials: "catalog", notes: "settings", colors: "settings" };
  if (isManager && typeof tab === "string" && Object.hasOwn(aliases, tab)) redirect(`/admin?tab=${aliases[tab]}`);
  if (!isManager && tab !== "my-card" && canManageResources) redirect("/admin/updates");
  const selectedTab = typeof tab === "string" && ["listings", "catalog", "settings", "users", "regions", "educators", "my-card"].includes(tab)
    ? tab as AdminTab : "attention";
  const canManageColors = isManager && selectedTab === "settings" &&
    (await s.rpc("can_manage_market_colors")).data === true;

  const regions=regionsResult.data || [];
  const subregions=subregionsResult.data || [];
  let managerProfiles:any[]=[];
  let listings:any[]=[]; let manufacturers:any[]=[]; let materials:any[]=[];
  let colors:any[]=[]; let notes:any[]=[]; let sellers:any[]=[]; let allowIncomplete=false;
  let marketRegions:any[]=[]; let marketSubregions:any[]=[];
  let educatorManagerUnavailable=false;

  if (isManager) {
    const [educatorsResult,listingsResult,manufacturersResult,materialsResult,colorsResult,
      notesResult,sellersResult,settingsResult,marketRegionsResult,marketSubregionsResult]=await Promise.all([
      s.rpc("get_admin_educator_workspace"),
      s.from("listings").select(`id,owner_id,manufacturer_id,design,model,price,status,created_at,updated_at,
        manufacturer:manufacturers(name),materials:listing_materials(material_id)`)
        .neq("status","deleted").order("updated_at",{ascending:false}),
      s.from("manufacturers").select("*").order("name"),
      s.from("materials").select("*").order("name"),
      canManageColors ? s.from("colors").select("*").order("sort_order") : Promise.resolve({ data: [] }),
      s.from("help_notes").select("*").order("section_label").order("placement"),
      s.rpc("admin_list_sellers"),
      s.from("site_settings").select("allow_incomplete_listings").eq("singleton",true).maybeSingle(),
      s.from("regions").select("*").order("sort_order"),
      s.from("subregions").select("*").order("sort_order"),
    ]);
    educatorManagerUnavailable=Boolean(educatorsResult.error);
    marketRegions=marketRegionsResult.data || [];
    marketSubregions=marketSubregionsResult.data || [];
    managerProfiles=Array.isArray(educatorsResult.data) ? educatorsResult.data : [];
    listings=listingsResult.data || []; manufacturers=manufacturersResult.data || [];
    materials=materialsResult.data || []; colors=colorsResult.data || [];
    notes=notesResult.data || []; sellers=sellersResult.data || [];
    allowIncomplete=Boolean(settingsResult.data?.allow_incomplete_listings);
  }

  const areasUnavailable=Boolean(regionsResult.error || subregionsResult.error);
  const unavailable=<p role="status">אזור המדריכות אינו זמין כרגע. כדאי לנסות שוב בהמשך.</p>;
  const experiencesEnabled = profile?.published && ["active", "paused"].includes(profile.status)
    ? (await publishedExperiences(profile.id)) !== null
    : false;
  const directory = profile?.published ? await getDirectoryData().catch(() => null) : null;
  const publicEducator = directory?.educators.find((educator) => educator.id === profile?.id);
  const myCard=workspaceResult.error || areasUnavailable ? unavailable : (
    <EducatorWorkspace profile={profile} managerProfiles={[]} view="own" experiencesEnabled={experiencesEnabled}
      publicProfilePath={publicEducator ? educatorPath(publicEducator) : undefined}
      regions={regions} subregions={subregions} />
  );

  return <main className="page">
    <h1>לוח בקרה</h1>
    {isManager ? <AdminClient key={selectedTab} userId={user.id} listings={listings} manufacturers={manufacturers}
      materials={materials} colors={colors} regions={marketRegions} subregions={marketSubregions}
      notes={notes} sellers={sellers} allowIncomplete={allowIncomplete} tab={selectedTab} canManageColors={canManageColors}
      activity={selectedTab === "attention" ? <DashboardActivity /> : null}
      myCard={myCard}
      educatorManagement={educatorManagerUnavailable || areasUnavailable ? unavailable : (
        <><InstructorAccessForm /><EducatorWorkspace profile={null} managerProfiles={managerProfiles} view="manager"
          regions={regions} subregions={subregions} /></>
      )} /> : myCard}
  </main>;
}
