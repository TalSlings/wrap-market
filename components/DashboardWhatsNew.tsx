"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardWhatsNew({ body, version, userId }: {
  body: string;
  version: number;
  userId: string;
}) {
  const pathname = usePathname();
  const storageKey = `ksharim-dashboard-update:${userId}`;
  const update = String(version);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(storageKey) !== update);
    } catch {
      setVisible(true);
    }
  }, [storageKey, update]);

  if (!visible || pathname === "/admin/updates") return null;

  function dismiss() {
    try {
      window.localStorage.setItem(storageKey, update);
    } catch {
      // The notice can still be dismissed for this visit.
    }
    setVisible(false);
  }

  const preview = body.length > 220 ? `${body.slice(0, 220).replace(/\s+\S*$/, "").trim()}…` : body;

  return <aside className="dashboard-news" aria-labelledby="dashboard-news-title">
    <div className="dashboard-news-heading">
      <h2 id="dashboard-news-title">מה חדש?</h2>
      <button type="button" className="dashboard-news-close" onClick={dismiss}
        aria-label="סגירת עדכון מה חדש">×</button>
    </div>
    <p className="dashboard-news-body">{preview}</p>
    {preview !== body && <Link href="/admin/updates" className="dashboard-news-link">לקריאת העדכון המלא</Link>}
  </aside>;
}
