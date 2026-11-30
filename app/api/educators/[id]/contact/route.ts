import { whatsappNumber } from "@/lib/educator-contact-options";
import { NextResponse } from "next/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
    return NextResponse.json({ error: "invalid educator" }, { status: 400 });
  const supabase = createPublicServerClient();
  const { data, error } = await supabase.rpc("get_public_educator_contact", { p_educator_id: id });
  if (error) return NextResponse.json({ error: "contact unavailable" }, { status: 503 });
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  const phone = typeof row.phone === "string" ? row.phone.trim() : "";
  const whatsapp = whatsappNumber(phone);
  if (new URL(request.url).searchParams.get("channel") === "whatsapp") {
    if (!whatsapp) return NextResponse.redirect(new URL(`/educators/${id}#educator-contact`, request.url));
    const destination = new URL(`https://wa.me/${whatsapp}`);
    destination.searchParams.set("text", "היי, הגעתי אלייך דרך אתר קשרים ואשמח לברר לגבי הדרכת נשיאה.");
    return NextResponse.redirect(destination, { headers: { "Cache-Control": "private, no-store" } });
  }
  return NextResponse.json({ phone: phone || null, whatsapp },
    { headers: { "Cache-Control": "private, no-store" } });
}
