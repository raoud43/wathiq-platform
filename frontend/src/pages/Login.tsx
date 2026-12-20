import { FormEvent, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Mark } from "../lib";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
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
    <div className="authw">
      <section className="apanel" aria-hidden="true">
        <svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice"><g fill="none"><path d="M-80 760A560 560 0 0 1 480 200" stroke="#00aeef" strokeWidth="3" /><path d="M-80 760A440 440 0 0 1 360 320" stroke="#80bde3" strokeWidth="3" opacity=".7" /><path d="M-80 760A320 320 0 0 1 240 440" stroke="#fff" strokeWidth="3" opacity=".35" /></g><circle cx="480" cy="200" r="11" fill="#fcaf26" /></svg>
        <div className="atx"><b>وثّق</b><p>كل إجراء موثّق، وكل قرار مبرَّر.</p><ul><li>تدقيق ذكي لكل مسودة قبل الاعتماد</li><li>مخطط Swimlane يُبنى أمام عينيك</li><li>جاهزية 100% قبل أن تصل إلى المختص</li></ul></div>
      </section>
      <div className="aform"><div className="afi">
        <div className="logo"><Mark s={64} /></div>
        <h1>{signup ? "إنشاء حساب جديد" : <>مرحبًا بك <span className="wv">👋</span></>}</h1>
        <p className="muted">{signup ? "انضم برمز الدعوة الذي أصدرته إدارة التميز، ويتحدد دورك تلقائيًا." : "سجّل دخولك لمتابعة عملك في وثّق."}</p>
        {msg && <div className="msg bad" role="alert">{msg}</div>}
        <form id="f" noValidate onSubmit={submit}>
          {signup && <div className="field"><label htmlFor="nm">الاسم الكامل</label><input id="nm" autoComplete="name" value={f.name} onChange={set("name")} /></div>}
          <div className="field"><label htmlFor="em">البريد الإلكتروني</label><input id="em" type="email" dir="ltr" autoComplete="username" value={f.email} onChange={set("email")} /></div>
          <div className="field"><label htmlFor="pw">كلمة المرور</label><div className="pwf"><input id="pw" type={show ? "text" : "password"} dir="ltr" autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={set("password")} />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="إظهار كلمة المرور" aria-pressed={show}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg></button></div></div>
          {signup && <div className="field"><label htmlFor="inv">رمز الدعوة</label><input id="inv" dir="ltr" autoComplete="off" value={f.invite} onChange={set("invite")} /></div>}
          <button className="btn big2" disabled={busy}>{signup ? "إنشاء الحساب" : "تسجيل الدخول"}</button>
        </form>
        <p className="alt">{signup ? <>لديك حساب؟ <button className="lnk" onClick={() => { setSignup(false); setMsg(""); }}>تسجيل الدخول</button></> : <>ليس لديك حساب؟ <button className="lnk" onClick={() => { setSignup(true); setMsg(""); }}>إنشاء حساب جديد</button></>}</p>
      </div></div>
    </div>
  );
}
