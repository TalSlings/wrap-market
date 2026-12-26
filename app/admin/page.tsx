import { dashboardContext, dashboardUser } from "@/lib/dashboard-auth";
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
    title:"קשרים - ניהול אתר",
    description:"ניהול האתר ולשוניות המדריכות של קשרים.",
    url:"/admin",
  }),
  robots:{index:false,follow:false},
};

export default async function AdminPage({
  searchParams,
}: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const s=await createClient();
  const user = await dashboardUser();
  if (!user) redirect("/login?next=/admin");
  const {tab}=await searchParams;


  const [contextResult,workspaceResult,legacyAdminResult]=await Promise.all([
    dashboardContext(),
    s.rpc("get_my_educator_workspace"),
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
  const isOwnCard = !isManager || selectedTab === "my-card";
  const needsAreas = isOwnCard || selectedTab === "educators";
  const needsCatalog = ["attention", "listings", "catalog"].includes(selectedTab);
  const needsListings = needsCatalog || selectedTab === "users";
  const emptyResult = { data: null, error: null };
  const manufacturersQuery = s.from("manufacturers").select("*").order("name");
  const materialsQuery = s.from("materials").select("*").order("name");
  if (selectedTab === "attention") {
    manufacturersQuery.not("created_by", "is", null).is("reviewed_at", null);
    materialsQuery.not("created_by", "is", null).is("reviewed_at", null);
  }

  const [colorsAccess, regionsResult, subregionsResult, experiences, directory] = await Promise.all([
    isManager && selectedTab === "settings" ? s.rpc("can_manage_market_colors") : emptyResult,
    needsAreas ? s.from("regions").select("id,name,sort_order,active").eq("active", true).order("sort_order") : emptyResult,
    needsAreas ? s.from("subregions").select("id,name,region_id,sort_order,active").eq("active", true).order("sort_order") : emptyResult,
    isOwnCard && profile?.published && ["active", "paused"].includes(profile.status) ? publishedExperiences(profile.id) : null,
    isOwnCard && profile?.published ? getDirectoryData().catch(() => null) : null,
  ]);
  const canManageColors = colorsAccess.data === true;
  const regions = regionsResult.data || [];
  const subregions = subregionsResult.data || [];
  let managerProfiles:any[]=[];
  let listings:any[]=[]; let manufacturers:any[]=[]; let materials:any[]=[];
  let colors:any[]=[]; let notes:any[]=[]; let sellers:any[]=[]; let allowIncomplete=false;
  let marketRegions:any[]=[]; let marketSubregions:any[]=[];
  let educatorManagerUnavailable=false;

  if (isManager) {
    const [educatorsResult,listingsResult,manufacturersResult,materialsResult,colorsResult,
      notesResult,sellersResult,settingsResult,marketRegionsResult,marketSubregionsResult]=await Promise.all([
      selectedTab === "educators" ? s.rpc("get_admin_educator_workspace") : emptyResult,
      needsListings ? s.from("listings").select(`id,owner_id,manufacturer_id,design,model,price,status,created_at,updated_at,
        manufacturer:manufacturers(name),materials:listing_materials(material_id)`)
        .neq("status","deleted").order("updated_at",{ascending:false}) : emptyResult,
      needsCatalog ? manufacturersQuery : emptyResult,
      needsCatalog ? materialsQuery : emptyResult,
      canManageColors ? s.from("colors").select("*").order("sort_order") : emptyResult,
      selectedTab === "settings" ? s.from("help_notes").select("*").order("section_label").order("placement") : emptyResult,
      selectedTab === "users" ? s.rpc("admin_list_sellers") : emptyResult,
      selectedTab === "settings" ? s.from("site_settings").select("allow_incomplete_listings").eq("singleton",true).maybeSingle() : emptyResult,
      selectedTab === "regions" ? s.from("regions").select("*").order("sort_order") : emptyResult,
      selectedTab === "regions" ? s.from("subregions").select("*").order("sort_order") : emptyResult,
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
  const experiencesEnabled = experiences !== null;
  const publicEducator = directory?.educators.find((educator) => educator.id === profile?.id);
  const myCard = !isOwnCard ? null : workspaceResult.error || areasUnavailable ? unavailable : (
    <EducatorWorkspace profile={profile} managerProfiles={[]} view="own" experiencesEnabled={experiencesEnabled}
      publicProfilePath={publicEducator ? educatorPath(publicEducator) : undefined}
      regions={regions} subregions={subregions} />
  );

  return <main className="page">
    <h1>ניהול אתר</h1>
    {isManager ? <AdminClient key={selectedTab} userId={user.id} listings={listings} manufacturers={manufacturers}
      materials={materials} colors={colors} regions={marketRegions} subregions={marketSubregions}
      notes={notes} sellers={sellers} allowIncomplete={allowIncomplete} tab={selectedTab} canManageColors={canManageColors}
      activity={selectedTab === "attention" ? <DashboardActivity /> : null}
      myCard={myCard}
      educatorManagement={selectedTab !== "educators" ? null : educatorManagerUnavailable || areasUnavailable ? unavailable : (
        <><InstructorAccessForm /><EducatorWorkspace profile={null} managerProfiles={managerProfiles} view="manager"
          regions={regions} subregions={subregions} /></>
      )} /> : myCard}
  </main>;
}
