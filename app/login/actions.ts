"use server";

import { cookies } from "next/headers";
import { AUTH_RETURN_COOKIE, DEFAULT_AUTH_RETURN, safeAuthReturn } from "@/lib/authReturn";

export async function rememberAuthReturn(next: string) {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_RETURN_COOKIE, safeAuthReturn(next) || DEFAULT_AUTH_RETURN, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
  });
}
