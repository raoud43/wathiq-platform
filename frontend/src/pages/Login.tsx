import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Logo } from "../ui";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [f, setF] = useState({ name: "", email: "", password: "", invite: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await api(mode === "in" ? "/auth/login" : "/auth/register", { body: mode === "in" ? { email: f.email, password: f.password } : f });
      login(r.token, r.user); nav("/");
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-full grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-md">
        <div className="flex items-center gap-3 mb-1"><Logo size={40} /><div><div className="text-2xl font-bold">وثّق</div><div className="text-sm text-muted">المساعد الذكي للإجراءات · إدارة التميز المؤسسي</div></div></div>
        <div className="flex border-b border-line my-4">
          <button type="button" className={`tab ${mode === "in" ? "tab-on" : ""}`} onClick={() => setMode("in")}>تسجيل الدخول</button>
          <button type="button" className={`tab ${mode === "up" ? "tab-on" : ""}`} onClick={() => setMode("up")}>حساب جديد برمز دعوة</button>
        </div>
        <div className="flex flex-col gap-3">
          {mode === "up" && <input id="name" className="input" placeholder="الاسم الكامل" value={f.name} onChange={set("name")} required />}
          <input id="email" type="email" dir="ltr" className="input text-start" placeholder="البريد الإلكتروني" value={f.email} onChange={set("email")} required />
          <input id="password" type="password" dir="ltr" className="input text-start" placeholder="كلمة المرور" value={f.password} onChange={set("password")} required minLength={mode === "up" ? 8 : 1} />
          {mode === "up" && <input id="invite" dir="ltr" className="input text-start" placeholder="رمز الدعوة" value={f.invite} onChange={set("invite")} required />}
          {err && <div className="text-bad text-sm font-semibold" role="alert">{err}</div>}
          <button className="btn h-11" disabled={busy}>{busy ? "…" : mode === "in" ? "دخول" : "إنشاء الحساب"}</button>
          {mode === "up" && <p className="text-xs text-muted m-0">رمز الدعوة يصدره مدير الإدارة، ويحدد دورك في المنصة.</p>}
        </div>
      </form>
    </div>
  );
}
