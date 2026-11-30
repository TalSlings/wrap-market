import Link from "next/link";

const tabs = [
  ["/admin", "לוח בקרה"],
  ["/admin/resources", "קבוצות ומשאבים"],
  ["/admin/updates", "עדכונים למדריכות"],
] as const;

export default function EducatorDashboardNav({ current }: { current: typeof tabs[number][0] }) {
  return <nav className="toolbar" aria-label="לוח הבקרה">
    {tabs.map(([href, label]) => <Link key={href} className={href === current ? "btn primary" : "btn"}
      href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>)}
  </nav>;
}
