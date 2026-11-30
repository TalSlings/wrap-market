"use client";

import { useState } from "react";
import { savePrimaryEducatorContact } from "@/app/admin/educator-contact/actions";
import { contactOptions, isContactChannel } from "@/lib/educator-contact-options";

export default function EducatorPrimaryContactEditor({ channel, tiktok }: { channel: unknown; tiktok?: string | null }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return <form className="educator-editor-section educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const result = await savePrimaryEducatorContact(form);
      setMessage(result.error || "כפתור הפנייה נשמר.");
    } catch {
      setMessage("לא הצלחנו לשמור את כפתור הפנייה.");
    } finally {
      setBusy(false);
    }
  }}>
    <h3>כפתור פנייה ראשי</h3>
    <p>זה הכפתור הכי חשוב בכרטיס שלך. הוא נשאר זמין בזמן הגלילה ומוביל אנשים שכבר מתעניינים בהדרכה איתך לצעד הבא. לאן תרצי שהכפתור יוביל אותם? לאתר שלך, לאינסטגרם או ישר לוואטסאפ? רק את יודעת מה נכון לך.</p>
    <p className="muted">כדי לבחור אתר או רשת חברתית, שמרי קודם את הקישור בפרטי הכרטיס. קישור לטיקטוק אפשר לשמור כאן.</p>
    <label htmlFor="educator-primary-contact">לאן הכפתור יוביל?</label>
    <select id="educator-primary-contact" name="channel" defaultValue={isContactChannel(channel) ? channel : "whatsapp"} disabled={busy}>
      {Object.entries(contactOptions).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
    </select>
    <label htmlFor="educator-tiktok">קישור לטיקטוק (רשות)</label>
    <input id="educator-tiktok" name="tiktok" type="url" defaultValue={tiktok || ""} dir="ltr" disabled={busy} />
    <button className="btn" disabled={busy}>{busy ? "שומרת…" : "שמירת כפתור פנייה"}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
