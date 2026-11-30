import { createServerClient } from "@supabase/ssr";
import { NextResponse,type NextRequest } from "next/server";
import { AUTH_RETURN_COOKIE, fallbackAuthCallback } from "@/lib/authReturn";
export async function proxy(request:NextRequest){
  const callback=fallbackAuthCallback(request.nextUrl,request.cookies.get(AUTH_RETURN_COOKIE)?.value);
  if (callback) return NextResponse.redirect(callback);
  let response=NextResponse.next({request});
  const supabase=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{cookies:{getAll(){return request.cookies.getAll()},setAll(items){items.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});items.forEach(({name,value,options})=>response.cookies.set(name,value,options))}}});
  await supabase.auth.getClaims();
  return response;
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]};
