import "server-only";

import nodemailer from "nodemailer";

export function feedbackMailer() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "");
  const origin = process.env.EDUCATOR_FEEDBACK_SITE_URL?.trim();
  if (!user || !pass || !origin) return null;

  let inbox: URL;
  try {
    inbox = new URL("/admin/educator-feedback", origin);
  } catch {
    return null;
  }
  if (inbox.protocol !== "https:" || inbox.username || inbox.password) return null;

  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 8000,
  });

  return (to: string) => transport.sendMail({
    from: { name: "קשרים", address: user },
    to,
    subject: "פנייה פרטית חדשה בקשרים",
    text: `התקבלה פנייה פרטית אחרי הדרכה. אפשר לקרוא אותה אחרי כניסה לתיבת הפניות בקשרים.\n\n${inbox.href}`,
  });
}
