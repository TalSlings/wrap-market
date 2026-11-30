"use client";

import { useEffect, useState } from "react";
import { saveResource, saveResourceNote } from "@/app/admin/resources/actions";
import { sanitizeProfileImage } from "@/lib/image";

const defaultCrop = { zoom: 1, x: 50, y: 50 };
const maxImageSize = 15 * 1024 * 1024;

export default function CommunityResourceForm({ children, note = false, confirmPublicEdit = false, cropImage = false }: {
  children: React.ReactNode; note?: boolean; confirmPublicEdit?: boolean; cropImage?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const [image, setImage] = useState<File | null>(null);
  const [crop, setCrop] = useState(defaultCrop);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!image || image.size > maxImageSize) {
      setPreview("");
      return;
    }
    let current = true;
    let url: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await sanitizeProfileImage(image, 160, 0.86, crop);
        if (!current) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      } catch {
        if (current) setPreview("");
      }
    }, 90);
    return () => {
      current = false;
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [image, crop]);

  return <form className="educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    if (confirmPublicEdit && !window.confirm("השמירה תעדכן מיד את ההמלצות בעמוד ״איפה לקנות יד 2״ לכל מי שמבקר באתר. לשמור את השינויים?")) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const file = form.get("imageFile");
      if (file instanceof File && file.size) {
        if (file.size > maxImageSize) {
          setMessage("אפשר להעלות תמונה בגודל של עד 15MB.");
          return;
        }
        form.set("imageFile", await sanitizeProfileImage(file, 512, 0.86, crop), "group.jpg");
      } else {
        form.delete("imageFile");
      }
      const error = await (note ? saveResourceNote(form) : saveResource(form));
      setMessage(error || "השינויים נשמרו.");
      if (!error && !note && !form.get("id")) {
        setImage(null);
        setCrop(defaultCrop);
        setFormVersion((value) => value + 1);
      }
    } catch {
      setMessage("לא הצלחנו לשמור. כדאי לבדוק שהתמונה נפתחת במכשיר ולנסות שוב.");
    } finally {
      setBusy(false);
    }
  }}>
    <fieldset key={formVersion} disabled={busy}>
      {cropImage && <>
        <label>העלאת תמונת קבוצה (רשות) <input name="imageFile" type="file" accept="image/*"
          onChange={(event) => {
            setPreview("");
            setCrop(defaultCrop);
            setImage(event.target.files?.[0] ?? null);
          }} /></label>
        {image && image.size <= maxImageSize && <div>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="community-group-crop-preview" src={preview} alt="תצוגה מקדימה של תמונת הקבוצה" />
          )}
          <p>כווני את החיתוך עד שהחלק הרצוי מופיע בעיגול.</p>
          <label>זום <input type="range" min="1" max="3" step="0.05" value={crop.zoom}
            onChange={(event) => setCrop({ ...crop, zoom: Number(event.target.value) })} /></label>
          <label>מיקום אופקי <input type="range" min="0" max="100" value={crop.x} dir="ltr"
            onChange={(event) => setCrop({ ...crop, x: Number(event.target.value) })} /></label>
          <label>מיקום אנכי <input type="range" min="0" max="100" value={crop.y} dir="ltr"
            onChange={(event) => setCrop({ ...crop, y: Number(event.target.value) })} /></label>
        </div>}
      </>}
      {children}
      <button className="btn primary">{busy ? "שומרת…" : "שמירה"}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
