export const AUTH_RETURN_COOKIE = "ksharim-auth-return";
export const AUTH_CALLBACK_PATH = "/auth/callback";
export const DEFAULT_AUTH_RETURN = "/account";
const VALIDATION_ORIGIN = "https://return-path.invalid";

export function safeAuthReturn(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000 || !value.startsWith("/")) return null;
  // Reject ambiguous separators and controls, including when encoded in the path.
  const rawPath = value.split(/[?#]/, 1)[0];
  if (rawPath.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(rawPath) ||
      /%(?:2f|5c|00|09|0a|0d|25)/i.test(rawPath) || /[\r\n\t]/.test(value)) return null;
  try {
    const url = new URL(value, VALIDATION_ORIGIN);
    if (url.origin !== VALIDATION_ORIGIN || url.pathname.startsWith("//") ||
        url.pathname === "/login" || url.pathname.startsWith("/auth/")) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function fallbackAuthCallback(url: URL, pendingReturn: unknown): URL | null {
  // An auth provider can return a code to the site's default landing page.
  if (!safeAuthReturn(pendingReturn) || !["/", "/market", "/account"].includes(url.pathname)) return null;
  const code = url.searchParams.get("code");
  if (!code) return null;
  const callback = new URL(AUTH_CALLBACK_PATH, url.origin);
  callback.searchParams.set("code", code);
  return callback;
}
