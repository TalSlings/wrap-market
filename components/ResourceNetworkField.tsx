"use client";

import { useState } from "react";

export default function ResourceNetworkField({ current, networks }: { current: string; networks: string[] }) {
  const [name, setName] = useState(current);

  return <div>
    <label>בחירה מרשת קיימת
      <select className="select" value={networks.includes(name) ? name : ""} onChange={(event) => setName(event.target.value)}>
        <option value="">בחרי רשת קיימת</option>
        {networks.map((network) => <option key={network} value={network}>{network}</option>)}
      </select>
    </label>
    <label>שם המדריכה, המותג או הרשת (רשות)
      <input className="input" name="network" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
    </label>
    <p className="muted">קבוצות של אותה מדריכה, מותג או רשת יוצגו יחד באתר. בחרי שם שכבר קיים, או כתבי שם חדש. לקבוצה עצמאית אפשר להשאיר את השדה ריק.</p>
  </div>;
}
