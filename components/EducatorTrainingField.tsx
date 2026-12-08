"use client";

import { useState } from "react";

const clauwi = ["קורס מדריכות קלאו-ווי 1", "קורס מדריכות קלאו-ווי 1+2"] as const;
const volunteer = "קורס מתנדבי'ות נשיאה";

function parseTraining(value: string) {
  const lines = value.split("\n").map((line) =>
    /^קורס מדריכות ClauWi (1(?:\+2)?)$/i.test(line.trim())
      ? line.trim().replace(/ClauWi/i, "קלאו-ווי")
      : line,
  );
  return {
    course: [...clauwi].reverse().find((label) => lines.some((line) => line.trim() === label)) || "",
    volunteerCourse: lines.some((line) => line.trim() === volunteer),
    other: lines.filter((line) => !clauwi.some((label) => label === line.trim()) && line.trim() !== volunteer).join("\n").trim(),
  };
}

export default function EducatorTrainingField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const training = parseTraining(value);
  const [showOther, setShowOther] = useState(Boolean(training.other));

  function update(patch: Partial<typeof training>) {
    const next = { ...training, ...patch };
    onChange([next.course, next.volunteerCourse ? volunteer : "", next.other].filter(Boolean).join("\n"));
  }

  return <fieldset className="educator-editor-section">
    <legend>הכשרה</legend>
    <label className="educator-editor-field">קורס מדריכות קלאו-ווי
      <select value={training.course} onChange={(event) => update({ course: clauwi.find((label) => label === event.target.value) || "" })}>
        <option value="">ללא בחירה</option>
        {clauwi.map((label) => <option key={label} value={label}>{label}</option>)}
      </select>
    </label>
    <label><input type="checkbox" checked={training.volunteerCourse}
      onChange={(event) => update({ volunteerCourse: event.target.checked })} /> {volunteer}</label>
    <label><input type="checkbox" checked={showOther}
      onChange={(event) => {
        setShowOther(event.target.checked);
        if (!event.target.checked) update({ other: "" });
      }} /> אחר</label>
    {showOther && <label className="educator-editor-field">הכשרה נוספת
      <textarea defaultValue={training.other} onChange={(event) => update({ other: event.target.value })} />
    </label>}
  </fieldset>;
}
