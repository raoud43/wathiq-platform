import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Mark } from "../lib";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const local = sp.get("local") === "1"; /* مرحلة انتقالية: التسجيل المحلي مخفي حتى يُفعَّل Active Directory */
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", invite: "" });
  const [msg, setMsg] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.body.classList.add("authv"); return () => document.body.classList.remove("authv"); }, []);
  if (user) return <Navigate to="/" replace />;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg("");
    if (signup && !f.name.trim()) return setMsg("اكتب اسمك.");
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setMsg("أدخل بريدًا إلكترونيًا صحيحًا.");
    if (signup && f.password.length < 8) return setMsg("كلمة المرور 8 خانات على الأقل.");
    setBusy(true);
    try {
      const r = await api(signup ? "/auth/register" : "/auth/login", { body: signup ? f : { email: f.email, password: f.password } });
      login(r.token, r.user); nav("/");
    } catch (x: any) { setMsg(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="lg2">
      <div className="lg2-orbs" aria-hidden="true"><i /><i /><i /></div>
      <Link to="/" className="lg2-back">← الصفحة الرئيسية</Link>
      <div className="lg2-card">
        <aside className="lg2-side" aria-hidden="true">
          <Mark s={64} />
          <h2>كل إجراء موثّق،<br />وكل قرار مبرَّر.</h2>
          <ul><li><i>1</i>تدقيق ذكي لكل مسودة</li><li><i>2</i>مخطط Swimlane يُبنى أمام عينيك</li><li><i>3</i>جاهزية 100% قبل المختص</li></ul>
          <div className="lg2-bars"><i /><i /><i /><i /><i /></div>
        </aside>
        <div className="lg2-form">
          <h1>{signup ? "إنشاء حساب" : <>أهلًا بك <span className="wv">👋</span></>}</h1>
          <p className="muted">{signup ? "تسجيل محلي مؤقت. سيُستبدل بحساب المدينة." : "ادخل بحساب المدينة لمتابعة عملك في وثّق."}</p>
          {msg && <div className="msg bad" role="alert">{msg}</div>}
          <form id="f" noValidate onSubmit={submit}>
            {signup && <div className="field"><label htmlFor="nm">الاسم الكامل</label><input id="nm" autoComplete="name" value={f.name} onChange={set("name")} /></div>}
            <div className="field"><label htmlFor="em">البريد الإلكتروني</label><input id="em" type="email" dir="ltr" autoComplete="username" value={f.email} onChange={set("email")} /></div>
            <div className="field"><label htmlFor="pw">كلمة المرور</label><div className="pwf"><input id="pw" type={show ? "text" : "password"} dir="ltr" autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={set("password")} />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="إظهار كلمة المرور" aria-pressed={show}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg></button></div></div>
            {signup && <div className="field"><label htmlFor="inv">رمز الدعوة</label><input id="inv" dir="ltr" autoComplete="off" value={f.invite} onChange={set("invite")} /></div>}
            <button className="btn big2 lg2-go" disabled={busy}>{busy ? <span className="lg2-dots"><i /><i /><i /></span> : signup ? "إنشاء الحساب" : "تسجيل الدخول"}</button>
          </form>
          {local && <p className="alt">{signup ? <>لديك حساب؟ <button className="lnk" onClick={() => { setSignup(false); setMsg(""); }}>تسجيل الدخول</button></> : <>تسجيل محلي مؤقت: <button className="lnk" onClick={() => { setSignup(true); setMsg(""); }}>إنشاء حساب</button></>}</p>}
        </div>
      </div>
    </div>
  );
}
