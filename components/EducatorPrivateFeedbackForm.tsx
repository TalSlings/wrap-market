"use client";

import { useRef, useState } from "react";
import { submitPrivateFeedback } from "@/app/educators/feedback/actions";

type Props = {
  initialEducator: string;
  educators: { id: string; full_name: string }[];
  talId: string;
  alternate: { name: string; relation: string; educatorId?: string } | null;
};

export default function EducatorPrivateFeedbackForm({ initialEducator, educators, talId, alternate }: Props) {
  const [educator, setEducator] = useState(initialEducator);
  const [otherRecipient, setOtherRecipient] = useState(false);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const attemptId = useRef("");
  const aboutTal = educator === talId;
  const canChooseAlternate = Boolean(alternate && (!educator || educator !== alternate.educatorId));
  const useAlternate = aboutTal || (canChooseAlternate && otherRecipient);
  const recipient = useAlternate ? alternate : null;

  if (sent) return <p role="status">הפנייה התקבלה. {reply === "yes" && "נוכל לחזור אליכם בהודעה."}</p>;

  return <form className="educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      attemptId.current ||= crypto.randomUUID();
      const result = await submitPrivateFeedback(attemptId.current, educator, String(form.get("body") || ""),
        reply === "yes" ? String(form.get("phone") || "") : "", useAlternate);
      if (result.error) setError(result.error);
      else if (result.sent) setSent(true);
    } catch {
      setError("לא הצלחנו לשלוח כרגע. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }}>
    <fieldset disabled={busy}>
      <label htmlFor="private-educator">על איזו מדריכה תרצו לספר? (רשות)</label>
      <select id="private-educator" value={educator} onChange={(event) => {
        setEducator(event.target.value);
        setOtherRecipient(false);
      }}>
        <option value="">בלי לציין מדריכה</option>
        {educators.map(({ id, full_name }) => <option key={id} value={id}>{full_name}</option>)}
      </select>
      {!aboutTal && canChooseAlternate && <label><input type="checkbox" checked={otherRecipient}
        onChange={(event) => setOtherRecipient(event.target.checked)} /> אני רוצה לפנות ל{alternate!.name}</label>}
      <p aria-live="polite">{recipient
        ? `הפנייה תגיע רק ל${recipient.name} (${recipient.relation}).`
        : aboutTal
          ? "מסלול פרטי לפנייה בנוגע לטל עדיין לא זמין."
          : "הפנייה תגיע לטל שרעבי שיר, מדריכת נשיאה ומנהלת קשרים. היא לא תישלח למדריכה שעליה כתבתם."}</p>
      <label htmlFor="private-feedback-body">מה קרה?</label>
      <textarea id="private-feedback-body" name="body" required maxLength={3000} rows={6} />
      <fieldset>
        <legend>אפשר לחזור אליכם בהודעה?</legend>
        <p className="muted">מומלץ להשאיר מספר כדי שנוכל לשמוע עוד ולחשוב יחד מה יעזור בהמשך.</p>
        <label><input type="radio" name="reply" required checked={reply === "yes"} onChange={() => setReply("yes")} /> כן</label>
        <label><input type="radio" name="reply" required checked={reply === "no"} onChange={() => setReply("no")} /> שליחה בלי פרטי קשר</label>
        {reply === "yes" && <label>מספר טלפון להודעות <input type="tel" name="phone" required maxLength={24} autoComplete="tel" dir="ltr" /></label>}
      </fieldset>
      <button className="btn primary" disabled={aboutTal && !recipient}>{busy ? "שולחים…" : "שליחת פנייה פרטית"}</button>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </form>;
}
