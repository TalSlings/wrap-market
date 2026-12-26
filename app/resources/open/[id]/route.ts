import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resourceDb, resourceId, resourcePages, resourceUrl, type ResourceKind } from "@/lib/community-resources";

const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

type OpenContext = { params: Promise<{ id: string }> };

async function openResource(request: Request, { params }: OpenContext, allowGuest: boolean) {
  const { id } = await params;
  if (!resourceId.test(id)) return new NextResponse(null, { status: 404 });
  const db = resourceDb();
  const { data } = await db.from("community_resources").select("kind,destination,display_profile_ids")
    .eq("id", id).eq("hidden", false).is("deleted_at", null).maybeSingle();
  if (!data) return new NextResponse(null, { status: 404 });
  const headers = privateHeaders;
  const from = new URL(request.url).searchParams.get("profile");
  const page = from && data.display_profile_ids.includes(from) && resourceId.test(from)
    ? `/educators/${from}` : resourcePages[data.kind as ResourceKind];
  const destination = resourceUrl(data.destination);
  if (!destination) return new NextResponse(null, { status: 404, headers });
  const isWhatsAppInvite = destination.hostname === "chat.whatsapp.com";
  if (allowGuest && !isWhatsAppInvite) return new NextResponse(null, { status: 404, headers });
  if (data.kind === "whatsapp" && !isWhatsAppInvite) {
    return NextResponse.redirect(destination, { status: 303, headers });
  }

  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) {
    const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (allowGuest && secret && ip && isIP(ip)) {
      const clientKey = createHmac("sha256", secret).update(`whatsapp-guest:${ip}`).digest("hex");
      const { data: allowed } = await db.rpc("allow_community_guest_open", { p_client_key: clientKey });
      if (allowed) return NextResponse.redirect(destination, { status: 303, headers });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", isWhatsAppInvite ? `/resources/open/${id}` : `${page}#resource-${id}`);
    return NextResponse.redirect(login, { status: 303, headers });
  }
  const { data: allowed, error } = await db.rpc("allow_community_resource_open", { p_user_id: user.id });
  if (error) return new NextResponse("לא הצלחנו לפתוח את הקישור. אפשר לנסות שוב.", { status: 503, headers });
  if (!allowed) return new NextResponse("נפתחו הרבה קישורים בזמן קצר. אפשר לנסות שוב מאוחר יותר.", { status: 429, headers });
  return NextResponse.redirect(destination, { status: 303, headers });
}

export function GET(request: Request, context: OpenContext) {
  return openResource(request, context, false);
}

export function POST(request: Request, context: OpenContext) {
  const site = request.headers.get("sec-fetch-site");
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      (site && site !== "same-origin")) {
    return new NextResponse(null, { status: 403, headers: privateHeaders });
  }
  return openResource(request, context, true);
}
