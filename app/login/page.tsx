import LoginForm from "@/components/LoginForm";
import { DEFAULT_AUTH_RETURN, safeAuthReturn } from "@/lib/authReturn";

export default async function Login({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const returnTo = safeAuthReturn(next) || DEFAULT_AUTH_RETURN;
  const joiningGroup = /^\/resources\/open\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(returnTo);
  return <main className="page">
    <h1>{joiningGroup ? "התחברות להצטרפות לקבוצה" : "כניסה"}</h1>
    {joiningGroup && <p>כדי לצמצם ספאם ובוטים בקבוצות, צריך להתחבר לאתר. מיד אחר כך ייפתח קישור ההצטרפות לקבוצה שבחרת.</p>}
    {error === "auth_failed" && <p className="danger" role="alert">
      לא הצלחנו להשלים את ההתחברות. נסי שוב. אם נכנסת דרך המייל, פתחי את הקישור בדפדפן שבו ביקשת אותו.
    </p>}
    <LoginForm next={returnTo} />
    <p className="muted">בהמשך ההרשמה את מאשרת את תנאי השימוש ומדיניות הפרטיות.</p>
  </main>;
}
