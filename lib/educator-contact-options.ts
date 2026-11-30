export const contactOptions = {
  whatsapp: { label: "וואטסאפ", action: "פנייה בוואטסאפ", field: "phone" },
  website: { label: "אתר", action: "לאתר של המדריכה", field: "website_url" },
  instagram: { label: "אינסטגרם", action: "לאינסטגרם", field: "instagram_url" },
  facebook: { label: "פייסבוק", action: "לפייסבוק", field: "facebook_url" },
  tiktok: { label: "טיקטוק", action: "לטיקטוק", field: "tiktok_url" },
  other: { label: "קישור נוסף", action: "לקישור של המדריכה", field: "other_social_url" },
} as const;

export type ContactChannel = keyof typeof contactOptions;

export function isContactChannel(value: unknown): value is ContactChannel {
  return typeof value === "string" && Object.hasOwn(contactOptions, value);
}

export function contactWebUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function whatsappNumber(phone: unknown) {
  const digits = typeof phone === "string"
    ? phone.replace(/\D/g, "").replace(/^00/, "+").replace(/^0/, "972").replace(/^\+/, "")
    : "";
  return /^\d{11,15}$/.test(digits) ? digits : null;
}
