import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resourceDb, resourceId, resourcePages, resourceUrl, type ResourceKind } from "@/lib/community-resources";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!resourceId.test(id)) return new NextResponse(null, { status: 404 });
  const db = resourceDb();
  const { data } = await db.from("community_resources").select("kind,destination,display_profile_ids")
    .eq("id", id).eq("hidden", false).is("deleted_at", null).maybeSingle();
  if (!data) return new NextResponse(null, { status: 404 });
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) {
    const login = new URL("/login", request.url);
    const from = new URL(request.url).searchParams.get("profile");
    const page = from && data.display_profile_ids.includes(from) && resourceId.test(from)
      ? `/educators/${from}` : resourcePages[data.kind as ResourceKind];
    const isWhatsAppInvite = resourceUrl(data.destination)?.hostname === "chat.whatsapp.com";
    login.searchParams.set("next", isWhatsAppInvite ? `/resources/open/${id}` : `${page}#resource-${id}`);
    return NextResponse.redirect(login, { headers });
  }
  const { data: allowed, error } = await db.rpc("allow_community_resource_open", { p_user_id: user.id });
  if (error) return new NextResponse("לא הצלחנו לפתוח את הקישור. אפשר לנסות שוב.", { status: 503, headers });
  if (!allowed) return new NextResponse("נפתחו הרבה קישורים בזמן קצר. אפשר לנסות שוב מאוחר יותר.", { status: 429, headers });
  const destination = resourceUrl(data.destination);
  if (!destination) return new NextResponse(null, { status: 404, headers });
  return NextResponse.redirect(destination, { headers });
}
