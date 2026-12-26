"use client";

import { useState } from "react";

export default function ResourceNetworkField({ current, networks, position }: {
  current: string; networks: string[]; position: number | null;
}) {
  const existing = networks.find((network) => network.toLowerCase() === current.toLowerCase()) ?? "";
  const [selected, setSelected] = useState(existing);
  const [newName, setNewName] = useState(existing ? "" : current);
  const name = newName.trim() || selected;

  return <section>
    <h3>שיוך לרשת</h3>
    <p>קבוצות ומרחבי יד שנייה של אותה מדריכה, מותג או רשת יכולים להופיע יחד תחת אותו שם רשת בכל עמוד.</p>
    <p>כדי להצטרף לרשת קיימת, בחרי אותה מהרשימה. כדי לפתוח רשת, הזיני שם חדש. לקבוצה או למרחב עצמאיים, השאירי את שני השדות ריקים.</p>
    <label>בחירה מרשת קיימת
      <select className="select" value={selected} onChange={(event) => {
        setSelected(event.target.value);
        setNewName("");
      }}>
        <option value="">ללא בחירה</option>
        {networks.map((network) => <option key={network} value={network}>{network}</option>)}
      </select>
    </label>
    <label>שם רשת חדשה
      <input className="input" maxLength={100} value={newName} onChange={(event) => {
        setNewName(event.target.value);
        setSelected("");
      }} />
    </label>
    <input type="hidden" name="network" value={name} />
    <label>מיקום ברשת (רשות)
      <input className="input" name="networkPosition" type="number" min={1} max={9999} step={1}
        defaultValue={position ?? ""} disabled={!name} />
    </label>
    <p className="muted">זה הסדר שבו יופיעו הפריטים באותה רשת. 1 יופיע ראשון, 2 אחריו וכן הלאה. פריטים בלי מספר יופיעו אחרי הממוספרים.</p>
  </section>;
}
