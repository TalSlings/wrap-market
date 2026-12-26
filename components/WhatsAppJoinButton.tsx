"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

export default function WhatsAppJoinButton({ action, siteKey }: { action: string; siteKey: string }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !busy || !container.current) return;
    const turnstile = (window as Window & { turnstile?: Turnstile }).turnstile;
    if (!turnstile) return;
    let active = true;
    const fail = (message: string) => {
      if (!active) return;
      setMessage(message);
      setBusy(false);
    };
    const retry = () => fail("לא הצלחנו לאמת את הבקשה. אפשר לנסות שוב.");
    const widget = turnstile.render(container.current, {
      sitekey: siteKey,
      action: "whatsapp_join",
      appearance: "interaction-only",
      retry: "never",
      "error-callback": retry,
      "expired-callback": retry,
      "timeout-callback": retry,
      callback: async (token: string) => {
        try {
          const response = await fetch(action, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          });
          const result = await response.json();
          if (!active) return;
          if (response.ok && result.destination) {
            window.location.assign(result.destination);
          } else {
            fail(result.error || "לא הצלחנו לפתוח את הקישור. אפשר לנסות שוב.");
          }
        } catch {
          fail("לא הצלחנו לפתוח את הקישור. אפשר לנסות שוב.");
        }
      },
    });
    return () => {
      active = false;
      turnstile.remove(widget);
    };
  }, [action, busy, ready, siteKey]);

  return <>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      onReady={() => setReady(true)}
      onError={() => setMessage("בדיקת האבטחה לא נטענה. אפשר לרענן את העמוד ולנסות שוב.")} />
    <button type="button" className="btn" disabled={!ready || busy} onClick={() => {
      setMessage("");
      setBusy(true);
    }}>{busy ? "פותחים את וואטסאפ…" : "הצטרפות לקבוצה"}</button>
    <div ref={container} />
    {message && <p role="status">{message}</p>}
  </>;
}
