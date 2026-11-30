"use client";

import { useActionState } from "react";
import { grantInstructorAccess } from "@/app/admin/resources/actions";

export default function InstructorAccessForm() {
  const [message, action, busy] = useActionState(async (_previous: string, form: FormData) => {
    try {
      return await grantInstructorAccess(form) || "הרשאת המדריכה נשמרה.";
    } catch {
      return "לא הצלחנו לעדכן את ההרשאה.";
    }
  }, "");

  return <details className="section">
    <summary>מתן הרשאת מדריכה לחשבון קיים</summary>
    <p>ההרשאה נותנת גישה ללוח הבקרה ולעריכת משאבים לפי כללי האתר. היא אינה יוצרת או מפרסמת כרטיס מדריכה.</p>
    <form className="educator-feedback-form" action={action}>
      <label>כתובת המייל בחשבון או UID
        <input className="input" name="account" dir="ltr" maxLength={320} required disabled={busy} />
      </label>
      <button className="btn primary" disabled={busy}>{busy ? "שומרת…" : "מתן הרשאת מדריכה"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
