import "server-only";

export function whatsappVerificationSiteKey() {
  return process.env.TURNSTILE_SECRET_KEY ? process.env.TURNSTILE_SITE_KEY : undefined;
}
