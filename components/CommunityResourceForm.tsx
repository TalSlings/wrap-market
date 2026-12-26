"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveResource, saveResourceNote } from "@/app/admin/resources/actions";
import { sanitizeProfileImage } from "@/lib/image";

import GroupImageCrop, { defaultGroupCrop } from "@/components/GroupImageCrop";
const maxImageSize = 15 * 1024 * 1024;

export default function CommunityResourceForm({ children, note = false, confirmPublicEdit = false, shared = false, cropImage = false, roundImage = true, leadingFields, closePath, submitLabel = "שמירה" }: {
  children: React.ReactNode; note?: boolean; confirmPublicEdit?: boolean; shared?: boolean; cropImage?: boolean; roundImage?: boolean; leadingFields?: React.ReactNode; closePath?: string; submitLabel?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const [image, setImage] = useState<File | null>(null);
  const [crop, setCrop] = useState(defaultGroupCrop);
  return <form className="educator-feedback-form" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    if (confirmPublicEdit && !window.confirm("את עומדת לערוך את פסקת הפתיחה בעמוד ״איפה לקנות יד 2״. השינוי יפורסם מיד ויהיה גלוי לכולם באתר. את בטוחה שתרצי לשמור?")) return;
    const editor = event.currentTarget.closest("details");
    const form = new FormData(event.currentTarget);
    if ((shared || form.get("community") === "on") && !window.confirm(
      "זה מרחב משותף לקהילה. הפרטים שתשמרי יוצגו לכל מי שגולש באתר כשהמרחב גלוי. לשמור את השינויים?",
    )) return;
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
      if (!error && closePath) router.replace(closePath, { scroll: false });
      if (!error && editor?.isConnected) {
        editor.open = false;
        editor.querySelector("summary")?.focus();
      }
      if (!error && !note && !form.get("id")) {
        setImage(null);
        setCrop(defaultGroupCrop);
        setFormVersion((value) => value + 1);
      }
    } catch {
      setMessage("לא הצלחנו לשמור. כדאי לבדוק שהתמונה נפתחת במכשיר ולנסות שוב.");
    } finally {
      setBusy(false);
    }
  }}>
    <fieldset key={formVersion} disabled={busy}>
      {leadingFields}
      {cropImage && <>
        <label>{roundImage ? "העלאת תמונת קבוצה (רשות)" : "העלאת תמונה (רשות)"} <input name="imageFile" type="file" accept="image/*"
          onChange={(event) => {
            setCrop(defaultGroupCrop);
            setImage(event.target.files?.[0] ?? null);
          }} /></label>
        {image && image.size <= maxImageSize && <GroupImageCrop file={image} crop={crop} onChange={setCrop} disabled={busy} round={roundImage} />}
      </>}
      {children}
      <button className="btn primary">{busy ? "שומרת…" : submitLabel}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
