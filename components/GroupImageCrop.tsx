"use client";

import { useEffect, useRef, useState } from "react";

export type GroupCrop = { zoom: number; x: number; y: number };
export const defaultGroupCrop = { zoom: 1, x: 50, y: 50 };
type Point = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function gesture(points: Map<number, Point>) {
  const [first, second] = points.values();
  if (!first) return null;
  if (!second) return { ...first, distance: 0 };
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y) };
}

export default function GroupImageCrop({ file, crop, onChange, disabled, round = true }: {
  file: File; crop: GroupCrop; onChange: (crop: GroupCrop) => void; disabled: boolean; round?: boolean;
}) {
  const [url, setUrl] = useState("");
  const [ratio, setRatio] = useState(0);
  const points = useRef(new Map<number, Point>());
  const current = useRef(crop);
  const square = useRef<HTMLDivElement>(null);
  const width = Math.max(1, ratio);
  const height = Math.max(1, 1 / ratio);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    setRatio(0);
    current.current = defaultGroupCrop;
    points.current.clear();
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function transform(from: Point, to: Point, factor: number) {
    const frame = square.current?.getBoundingClientRect();
    if (!frame || !ratio || disabled) return;
    const previous = current.current;
    const zoom = clamp(previous.zoom * factor, 1, 4);
    const scale = zoom / previous.zoom;
    function axis(size: number, position: number, start: number, end: number) {
      const oldOffset = -(size * previous.zoom - 1) * position / 100;
      const space = size * zoom - 1;
      return space > 0 ? clamp(((start - oldOffset) * scale - end) / space * 100, 0, 100) : 50;
    }
    const next = {
      zoom,
      x: axis(width, previous.x, (from.x - frame.left) / frame.width, (to.x - frame.left) / frame.width),
      y: axis(height, previous.y, (from.y - frame.top) / frame.height, (to.y - frame.top) / frame.height),
    };
    current.current = next;
    onChange(next);
  }

  function zoomBy(factor: number) {
    const frame = square.current?.getBoundingClientRect();
    if (!frame) return;
    const center = { x: frame.left + frame.width / 2, y: frame.top + frame.height / 2 };
    transform(center, center, factor);
  }

  return <div className="community-group-crop" key={url}>
    <p>גררי את התמונה בתוך {round ? "העיגול" : "המסגרת"}. הגדילי או הקטיני בשתי אצבעות או בכפתורי הזום.</p>
    <div className="community-group-crop-preview" style={round ? undefined : { borderRadius: "var(--radius)" }} ref={square} tabIndex={disabled ? -1 : 0}
      aria-label="חיתוך תמונה. השתמשי בחצים להזזה ובפלוס או מינוס לזום."
      onPointerDown={(event) => {
        if (disabled || points.current.size >= 2 || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }}
      onPointerMove={(event) => {
        if (!points.current.has(event.pointerId)) return;
        const before = gesture(points.current);
        points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const after = gesture(points.current);
        if (before && after) transform(before, after, before.distance > 8 && after.distance > 8
          ? after.distance / before.distance : 1);
      }}
      onLostPointerCapture={(event) => { points.current.delete(event.pointerId); }}
      onKeyDown={(event) => {
        const movement: Record<string, Point> = {
          ArrowLeft: { x: -12, y: 0 }, ArrowRight: { x: 12, y: 0 },
          ArrowUp: { x: 0, y: -12 }, ArrowDown: { x: 0, y: 12 },
        };
        const step = movement[event.key];
        if (step) {
          event.preventDefault();
          transform({ x: 0, y: 0 }, step, 1);
        } else if (["+", "=", "-"].includes(event.key)) {
          event.preventDefault();
          zoomBy(event.key === "-" ? 1 / 1.2 : 1.2);
        }
      }}>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" draggable={false}
          onLoad={(event) => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
          style={ratio ? {
            width: `${width * crop.zoom * 100}%`, height: `${height * crop.zoom * 100}%`,
            left: `${-(width * crop.zoom - 1) * crop.x}%`, top: `${-(height * crop.zoom - 1) * crop.y}%`,
          } : { visibility: "hidden" }} />
      )}
    </div>
    <div className="toolbar" aria-label="זום לתמונה">
      <button className="btn" type="button" aria-label="הקטנת תמונה" disabled={disabled || !ratio || crop.zoom <= 1} onClick={() => zoomBy(1 / 1.2)}>−</button>
      <button className="btn" type="button" aria-label="הגדלת תמונה" disabled={disabled || !ratio || crop.zoom >= 4} onClick={() => zoomBy(1.2)}>+</button>
    </div>
  </div>;
}
