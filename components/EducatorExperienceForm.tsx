"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { markExperienceResumed, submitExperience } from "@/app/educators/feedback/actions";

export default function EducatorExperienceForm({ educatorId, signedIn }: { educatorId: string; signedIn: boolean }) {
  const [body, setBody] = useState("");
  const [attemptId, setAttemptId] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [ready, setReady] = useState(false);
  const key = `educator-experience:${educatorId}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const draft = JSON.parse(raw);
        if (typeof draft.body === "string" && typeof draft.id === "string") {
          setBody(draft.body);
          setAttemptId(draft.id);
          if (signedIn && draft.id) void markExperienceResumed(draft.id).catch(() => {});
        }
      }
    } catch {
      // Storage may be disabled or contain an older draft format.
    }
    setReady(true);
  }, [key, signedIn]);

  function saveDraft(text: string, id: string) {
    try {
      if (text) localStorage.setItem(key, JSON.stringify({ body: text, id }));
      else localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  return <form id="share-experience" className="educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const id = attemptId || crypto.randomUUID();
    setAttemptId(id);
    const saved = saveDraft(body, id);
    try {
      const result = await submitExperience(id, educatorId, body);
      if (result.error) setError(result.error);
      else if (result.login) {
        if (saved) setNeedsLogin(true);
        else setError("הדפדפן לא מאפשר לשמור את הטיוטה. אפשר להעתיק את הטקסט לפני הכניסה לחשבון.");
      } else if (result.sent) {
        saveDraft("", "");
        setBody("");
        setSent(true);
      }
    } catch {
      setError("לא הצלחנו לשלוח כרגע. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }}>
    <h3>שיתוף חוויית הדרכה</h3>
    {sent ? <p role="status">תודה ששיתפתם. החוויה התקבלה ותיבדק לפני פרסום.</p> : <>
      <label htmlFor="experience-text">מה הייתם רוצים שהורה אחר ידע לפני שהוא קובע הדרכה? גם משפט אחד מספיק.</label>
      <textarea id="experience-text" required maxLength={3000} rows={4} value={body} disabled={busy || !ready}
        onChange={(event) => {
          const text = event.target.value;
          setBody(text);
          setAttemptId("");
          setNeedsLogin(false);
          saveDraft(text, "");
        }} />
      <p className="muted">אפשר לספר עם איזו שאלה הגעתם, מה בהדרכה עזר לכם או מה הייתם רוצים שיהיה אחרת.</p>
      {!signedIn && <p className="muted">כדי לפרסם צריך להתחבר. הטיוטה נשמרת בדפדפן ותחכה לכם כאן אחרי הכניסה.</p>}
      {needsLogin ? <Link className="btn primary" href={`/login?next=${encodeURIComponent(`/educators/${educatorId}#share-experience`)}`}>כניסה לחשבון</Link>
        : <button className="btn primary" disabled={busy || !ready || !body.trim()}>{busy ? "שולחים…" : "שליחה"}</button>}
      {error && <p role="alert">{error}</p>}
    </>}
    <p><Link href={`/educators/feedback?educator=${educatorId}`}>פנייה פרטית אחרי הדרכה</Link></p>
  </form>;
}
