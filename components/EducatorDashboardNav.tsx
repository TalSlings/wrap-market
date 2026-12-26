"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export default function EducatorDashboardNav({ manager, resources, feedback }: {
  manager: boolean; resources: boolean; feedback: boolean;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  const tab = query.get("tab") || "attention";
  const marketTabs = [
    ["listings", "מודעות"],
    ["catalog", "יצרנים וחומרים"],
    ["settings", "הגדרות לוח"],
  ];
  function link(href: string, label: string, active: boolean, market = false) {
    return <Link key={href} href={href} aria-current={active ? "page" : undefined}
      className={`btn${active ? " primary" : ""}${market ? " dashboard-market-tab" : ""}`}>{label}</Link>;
  }
  const onDashboard = pathname === "/admin";

  return <nav className="toolbar dashboard-tabs" aria-label="לשוניות ניהול האתר">
    {manager && link("/admin", "דורש טיפול", onDashboard && tab === "attention")}
    {resources && link("/admin/updates", "עדכונים למדריכות", pathname === "/admin/updates")}
    {resources && link("/admin/resources", "קבוצות וואטסאפ ויד 2", pathname === "/admin/resources")}
    {link("/admin?tab=my-card", "הכרטיס שלי", onDashboard && tab === "my-card")}
    {manager && link("/admin?tab=educators", "ניהול מדריכות", onDashboard && tab === "educators")}
    {feedback && link("/admin/educator-feedback", "פניות וחוויות", pathname === "/admin/educator-feedback")}
    {manager && marketTabs.map(([key, label]) => link(`/admin?tab=${key}`, label, onDashboard && tab === key, true))}
    {manager && link("/admin?tab=users", "משתמשות", onDashboard && tab === "users")}
    {manager && link("/admin?tab=regions", "אזורים", onDashboard && tab === "regions")}
  </nav>;
}
