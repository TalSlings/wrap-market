import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_RETURN_COOKIE, DEFAULT_AUTH_RETURN, safeAuthReturn } from "@/lib/authReturn";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeAuthReturn(url.searchParams.get("next")) // For sign-ins initiated before this change.
    || safeAuthReturn(request.cookies.get(AUTH_RETURN_COOKIE)?.value)
    || DEFAULT_AUTH_RETURN;
  if (code) {
    const s = await createClient();
    const { error } = await s.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(new URL(next, url.origin));
      response.cookies.delete(AUTH_RETURN_COOKIE);
      return response;
    }
  }
  const login = new URL("/login", url.origin);
  login.searchParams.set("next", next);
  login.searchParams.set("error", "auth_failed");
  const response = NextResponse.redirect(login);
  response.cookies.delete(AUTH_RETURN_COOKIE);
  return response;
}
