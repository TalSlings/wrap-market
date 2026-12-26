"use client";

import { useState } from "react";
import { loadResourceEducatorRows } from "@/app/admin/resources/actions";
import type { ResourceEducatorRow } from "@/lib/community-resources";

export default function ResourceEducatorAccess({ kind, editorIds, displayIds, initialRows }: {
  kind: string;
  editorIds: string[];
  displayIds: string[];
  initialRows?: ResourceEducatorRow[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function load() {
    if (rows || loading) return;
    setFailed(false);
    setLoading(true);
    try {
      setRows(await loadResourceEducatorRows());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return <details onToggle={(event) => { if (event.currentTarget.open && !failed) void load(); }}>
    <summary>מדריכות</summary>
    <p>{kind === "whatsapp"
      ? "כאן אפשר לסמן מי יכולה לעזור לכן לערוך את פרטי הקבוצה, ובכרטיס של מי הקבוצה תופיע באתר."
      : "כאן אפשר לסמן מי יכולה לעזור לכן לערוך את פרטי המרחב, ובכרטיס של מי המרחב יופיע באתר."}</p>
    {!rows && <input type="hidden" name="defaultEditor" value="on" />}
    {loading && <p role="status">רשימת המדריכות נטענת…</p>}
    {failed && <p role="status">לא הצלחנו לטעון את הרשימה. <button type="button" className="text-link-button" onClick={load}>לנסות שוב</button></p>}
    {rows && <table className="resource-access-table">
      <thead><tr><th scope="col">מדריכה</th><th scope="col">יכולה לערוך</th><th scope="col">מוצג בכרטיס שלה</th></tr></thead>
      <tbody>{rows.map(({ accountId, cardId, name }) => <tr key={accountId ?? cardId}>
        <th scope="row">{name}</th>
        <td>{accountId ? <input type="checkbox" name="editors" value={accountId}
          aria-label={`הרשאת עריכה עבור ${name}`} defaultChecked={editorIds.includes(accountId)} /> : <span>אין חשבון</span>}</td>
        <td>{cardId ? <input type="checkbox" name="displayProfiles" value={cardId}
          aria-label={`הצגה בכרטיס של ${name}`} defaultChecked={displayIds.includes(cardId)} /> : <span>אין כרטיס</span>}</td>
      </tr>)}</tbody>
    </table>}
  </details>;
}
