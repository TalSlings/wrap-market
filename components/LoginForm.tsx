"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { rememberAuthReturn } from "@/app/login/actions";
import { AUTH_CALLBACK_PATH } from "@/lib/authReturn";

export default function LoginForm({
  next = "/account",
}: {
  next?: string;
}) {
  const s = createClient();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const google = async () => {
    setMsg("");
    setBusy(true);
    try {
      await rememberAuthReturn(next);
      const { error } = await s.auth.signInWithOAuth({
        provider: "google",
        options: { scopes: "openid email", redirectTo: location.origin + AUTH_CALLBACK_PATH },
      });
      if (error) { setMsg(error.message); setBusy(false); }
    } catch {
      setMsg("לא הצלחנו להתחיל את ההתחברות. נסי שוב.");
      setBusy(false);
    }
  };

  const send = async () => {
    setMsg("");
    setBusy(true);
    try {
      await rememberAuthReturn(next);
      const { error } = await s.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: location.origin + AUTH_CALLBACK_PATH },
      });
      if (error) setMsg(error.message);
      else setSent(true);
    } catch {
      setMsg("לא הצלחנו לשלוח קישור התחברות. נסי שוב.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="section">
      <button
        type="button"
        className="btn primary"
        style={{ width: "100%" }}
        onClick={google}
        disabled={busy}
      >
        המשך עם Google
      </button>

      <hr
        style={{
          border: 0,
          borderTop: "1px solid var(--line)",
          margin: "18px 0",
        }}
      />

      {!sent ? (
        <>
          <div className="field">
            <label htmlFor="login-email">כתובת מייל</label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button type="button" className="btn" onClick={send} disabled={busy}>
            שליחת קישור התחברות
          </button>
        </>
      ) : (
        <div className="notice" role="status">
          <b>שלחנו אלייך קישור התחברות</b>
          <p>
            פתחי את ההודעה שנשלחה ל־{email} ולחצי על הקישור כדי להיכנס.
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSent(false);
              setMsg("");
            }}
          >
            שימוש בכתובת אחרת
          </button>
        </div>
      )}

      {msg && (
        <p className="danger" role="alert">
          {msg}
        </p>
      )}
    </div>
  );
}
