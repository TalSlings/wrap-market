"use client";

import { useState } from "react";
import { saveResource, saveResourceNote } from "@/app/admin/resources/actions";
import { sanitizeProfileImage } from "@/lib/image";

export default function CommunityResourceForm({ children, note = false }: { children: React.ReactNode; note?: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return <form className="educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    setBusy(true);
    setMessage("");
    try {
      const file = form.get("imageFile");
      if (file instanceof File && file.size) {
        if (file.size > 15 * 1024 * 1024) {
          setMessage("אפשר להעלות תמונה בגודל של עד 15MB.");
          return;
        }
        form.set("imageFile", await sanitizeProfileImage(file), "group.jpg");
      } else {
        form.delete("imageFile");
      }
      const error = await (note ? saveResourceNote(form) : saveResource(form));
      setMessage(error || "השינויים נשמרו.");
      if (!error && !note && !form.get("id")) element.reset();
    } catch {
      setMessage("לא הצלחנו לשמור. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }}>
    <fieldset disabled={busy}>
      {children}
      <button className="btn primary">{busy ? "שומרת…" : "שמירה"}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
