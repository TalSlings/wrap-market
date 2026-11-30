import LoginForm from "@/components/LoginForm";
import { DEFAULT_AUTH_RETURN, safeAuthReturn } from "@/lib/authReturn";

export default async function Login({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return <main className="page">
    <h1>כניסה</h1>
    {error === "auth_failed" && <p className="danger" role="alert">
      לא הצלחנו להשלים את ההתחברות. נסי שוב. אם נכנסת דרך המייל, פתחי את הקישור בדפדפן שבו ביקשת אותו.
    </p>}
    <LoginForm next={safeAuthReturn(next) || DEFAULT_AUTH_RETURN} />
    <p className="muted">בהמשך ההרשמה את מאשרת את תנאי השימוש ומדיניות הפרטיות.</p>
  </main>;
}
