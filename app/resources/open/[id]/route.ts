import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { whatsappVerificationSiteKey } from "@/lib/whatsapp-verification";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resourceDb, resourceId, resourcePages, resourceUrl, type ResourceKind } from "@/lib/community-resources";

const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const isWhatsAppInvite = resourceUrl(data.destination)?.hostname === "chat.whatsapp.com";
  if (isWhatsAppInvite && whatsappVerificationSiteKey()) {
    return NextResponse.redirect(new URL(`${page}#resource-${id}`, request.url), { headers });
  }
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) {
    const login = new URL("/login", request.url);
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

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const retry = "לא הצלחנו לפתוח את הקישור. אפשר לנסות שוב.";
  const error = (message: string, status: number) =>
    NextResponse.json({ error: message }, { status, headers: privateHeaders });
  if (!resourceId.test(id) || !secret || !whatsappVerificationSiteKey()) return error(retry, 404);
  const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (!ip || !isIP(ip)) return error(retry, 503);
  const { token } = await request.json().catch(() => ({})) ?? {};
  if (typeof token !== "string" || !token || token.length > 2048) return error(retry, 400);

  try {
    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    if (!verification.ok) return error(retry, 503);
    const result = await verification.json();
    if (!result.success || result.action !== "whatsapp_join" ||
        result.hostname !== new URL(request.url).hostname) {
      return error("לא הצלחנו לאמת את הבקשה. אפשר לנסות שוב.", 403);
    }
    const db = resourceDb();
    const { data } = await db.from("community_resources").select("destination")
      .eq("id", id).eq("hidden", false).is("deleted_at", null).maybeSingle();
    const destination = resourceUrl(data?.destination ?? "");
    if (destination?.hostname !== "chat.whatsapp.com") return error(retry, 404);

    const clientKey = createHmac("sha256", secret).update(ip).digest("hex");
    const { data: allowed, error: limitError } = await db.rpc("allow_community_guest_open", { p_client_key: clientKey });
    if (limitError) return error(retry, 503);
    if (!allowed) return error("נפתחו הרבה קישורים בזמן קצר. אפשר לנסות שוב מאוחר יותר.", 429);
    return NextResponse.json({ destination: destination.href }, { headers: privateHeaders });
  } catch {
    return error(retry, 503);
  }
}
