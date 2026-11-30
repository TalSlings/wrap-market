"use client";

import { useRef, useState } from "react";
import { replaceEducatorPhoto } from "@/app/admin/educator-photo/actions";
import { sanitizeProfileImage } from "@/lib/image";

export default function EducatorPhotoEditor({ initialPhoto }: { initialPhoto?: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(initialPhoto);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  return <form className="educator-editor-section educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    if (!file || busy) return;
    if (file.size > 15 * 1024 * 1024) {
      setMessage("אפשר לבחור תמונה בגודל של עד 15MB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const image = await sanitizeProfileImage(file);
      const data = new FormData();
      data.set("photo", image, "profile.jpg");
      const result = await replaceEducatorPhoto(data);
      if (result.error) setMessage(result.error);
      else if (result.url) {
        setPhoto(result.url);
        setFile(null);
        if (input.current) input.current.value = "";
        setMessage("תמונת הכרטיס עודכנה.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "לא הצלחנו לשמור את התמונה.");
    } finally {
      setBusy(false);
    }
  }}>
    <h3>תמונת הכרטיס</h3>
    {photo && (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="educator-photo-preview" src={photo} alt="התמונה הנוכחית בכרטיס" width={96} height={96} />
    )}
    <label htmlFor="educator-photo">בחירת תמונה חדשה</label>
    <input id="educator-photo" ref={input} type="file" accept="image/*" disabled={busy}
      onChange={(event) => { setFile(event.target.files?.[0] || null); setMessage(""); }} />
    <button className="btn" disabled={!file || busy}>{busy ? "שומרת…" : "שמירת תמונה"}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
