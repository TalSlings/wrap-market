"use client";

import { useState } from "react";
import { changeResourceStatus } from "@/app/admin/resources/actions";

export default function ResourceStatusActions({ title, id, version, manager = false, pending = false,
  paused = false, canDelete = false, deleted = false }: {
  title: string; id: string; version: number; manager?: boolean; pending?: boolean;
  paused?: boolean; canDelete?: boolean; deleted?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!manager && !canDelete && !deleted) return null;

  async function change(action: string) {
    if (busy) return;
    if (action === "delete" && !window.confirm(`למחוק את ״${title}״? המשאב יוסר מהאתר ומכרטיסי המדריכות שבהם הוא מופיע.`)) return;
    setBusy(true);
    setMessage("");
    const form = new FormData();
    form.set("id", id);
    form.set("version", String(version));
    form.set("action", action);
    try {
      const error = await changeResourceStatus(form);
      setMessage(error || "הפעולה נשמרה.");
    } catch {
      setMessage("לא הצלחנו לעדכן את המשאב.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="toolbar">
    {deleted ? <button type="button" className="btn" disabled={busy} onClick={() => void change("restore")}>שחזור כמשאב מושהה</button> : <>
      {manager && pending && <button type="button" className="btn" disabled={busy} onClick={() => void change("approve")}>אישור</button>}
      {manager && <button type="button" className="btn" disabled={busy} onClick={() => void change(paused ? "show" : "pause")}>
        {paused ? "החזרה לאתר" : "השהיה"}
      </button>}
      {canDelete && <button type="button" className="btn" disabled={busy} onClick={() => void change("delete")}>מחיקה</button>}
    </>}
    {message && <span role="status">{message}</span>}
  </div>;
}
