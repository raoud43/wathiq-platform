import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { isStaff, useAuth } from "../auth";
import { Icn, Mark } from "../lib";
import "./landing.css";

const NAV: [string, string][] = [["play", "جرّبها"], ["journey", "الرحلة"], ["templates", "النماذج"], ["faq", "اسأل وثّق"]];

type Flaw = { id: string; tag: string; bad: string; good: string; fix: string };
const FLAWS: Flaw[] = [
  { id: "dur", tag: "الخطوة 4", bad: "مراجعة الطلب ← المدة: ؟", good: "مراجعة الطلب ← 3 أيام عمل", fix: "حدّد المدة" },
  { id: "raci", tag: "RACI", bad: "مساءَلان (A) في الخطوة 2", good: "مساءَل واحد: مدير الإدارة", fix: "وحّد المساءَلة" },
  { id: "own", tag: "التعريفات", bad: "لا يوجد مالك للإجراء", good: "المالك: إدارة الموارد البشرية", fix: "أضف المالك" },
  { id: "dgm", tag: "المخطط", bad: "لا يوجد مخطط Swimlane", good: "مخطط Swimlane جاهز", fix: "ولّد المخطط" },
];
const LANES = ["السفير", "المساعد الذكي", "المختص", "المدير"];
const STN: [number, string, string][] = [
  [0, "يرفع الدليل", "ملف Word واحد، بلا نماذج إضافية."],
  [1, "يدقّق ويقترح", "ثغرات، مساءَلات متعارضة، مدد ناقصة."],
  [0, "يطبّق ويولّد المخطط", "التعديلات تدخل الملف بتتبّع التغييرات."],
  [2, "يراجع ويوصي", "المقارنة بين الأصل والمعدّل، والإعادة بسبب مكتوب."],
  [3, "يعتمد نهائيًا", "الاعتماد من صلاحية المدير وحده."],
  [0, "يستلم الاعتماد", "الدليل + المخطط + Visio + تقرير PDF."],
];
const TPL: [string, string, string][] = [
  ["نموذج دليل توثيق الإجراء", "القالب المعتمد لصياغة تفاصيل الإجراء وخطواته ومسؤولياته.", "M12 6h18l8 8v28H12z M18 24h14 M18 32h14"],
  ["نموذج رسم مخطط الإجراء", "المرجع الخاص بتصميم المخطط التسلسلي للعمل (Swimlane).", "M4 12h40 M4 36h40 M19 24h17 M31 19l6 5-6 5"],
  ["نموذج فحص الإجراء", "المرجع المستخدم للتحقق من اكتمال عناصر الإجراء ومطابقته للمعايير.", "M8 10h32v32H8z M16 24l6 6 11-12"],
];
const FAQ: [string, string][] = [
  ["كيف أدخل إلى المنصة؟", "بحساب المدينة (Active Directory) نفسه. يتحدد دورك تلقائيًا من مجموعتك، ولا حاجة لرموز دعوة."],
  ["كيف تُحسب نسبة الجاهزية؟", "ترتفع مع كل ملاحظة تعالجها واستكمال المخطط والبيانات المطلوبة، حتى يصبح الإجراء جاهزًا 100%."],
  ["من يعتمد الإجراء؟", "يوصي المختص فنيًا، ويعتمد المدير نهائيًا. وهدف الاستجابة 48 ساعة."],
  ["أين تُحفظ بياناتي؟", "وفق ضوابط الحوكمة والبيئة المحلية المعتمدة للمدينة."],
];

function useReveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll(".lp [data-rv]")];
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, []);
}

function Ring({ p }: { p: number }) {
  const C = 2 * Math.PI * 44;
  return (
    <div className={`pg-ring ${p >= 100 ? "full" : ""}`} aria-label={`جاهزية ${p}%`}>
      <svg viewBox="0 0 100 100"><defs><linearGradient id="rg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#007dc5" /><stop offset="1" stopColor="#00aeef" /></linearGradient></defs>
        <circle cx="50" cy="50" r="44" className="bg" /><circle cx="50" cy="50" r="44" className="fg" stroke={p >= 100 ? "#37b550" : "url(#rg1)"} strokeDasharray={C} strokeDashoffset={C * (1 - p / 100)} transform="rotate(-90 50 50)" /></svg>
      <b>{p}<small>%</small></b>
    </div>
  );
}

const lanePos = (l: number) => 52 + l * 92;
const stX = (i: number) => 110 + i * 156;
const PATH = (() => {
  let d = `M${stX(0)} ${lanePos(STN[0][0])}`;
  for (let i = 1; i < STN.length; i++) { const x1 = stX(i - 1), x2 = stX(i), mx = (x1 + x2) / 2; d += ` H${mx - 18} Q${mx} ${lanePos(STN[i - 1][0])} ${mx} ${(lanePos(STN[i - 1][0]) + lanePos(STN[i][0])) / 2} T${mx + 18} ${lanePos(STN[i][0])} H${x2}`; }
  return d;
})();

function Journey() {
  const box = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const [p, setP] = useState(0);
  const [tok, setTok] = useState<[number, number]>([stX(0), lanePos(0)]);
  const [len, setLen] = useState(1);
  useEffect(() => { if (path.current) setLen(path.current.getTotalLength()); }, []);
  useEffect(() => {
    const f = () => {
      const r = box.current!.getBoundingClientRect(), vh = innerHeight;
      const v = Math.max(0, Math.min(1, (vh * 0.75 - r.top) / (r.height * 0.9)));
      setP(matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : v);
    };
    f(); addEventListener("scroll", f, { passive: true }); addEventListener("resize", f);
    return () => { removeEventListener("scroll", f); removeEventListener("resize", f); };
  }, []);
  useEffect(() => { if (path.current) { const q = path.current.getPointAtLength(len * p); setTok([q.x, q.y]); } }, [p, len]);
  const act = Math.min(STN.length - 1, Math.round(p * (STN.length - 1)));
  return (
    <div ref={box} className="jr">
      <div className="jr-scroll"><svg viewBox="0 0 1040 392" className="jr-svg" role="img" aria-label="رحلة الإجراء عبر المسارات">
        {LANES.map((n, k) => <g key={k}><rect x="2" y={k * 92 + 6} width="1036" height="86" rx="18" className={`lane l${k}`} /><text x="1022" y={lanePos(k) + 5} textAnchor="start" className="lt">{n}</text></g>)}
        <path d={PATH} className="trk" /><path ref={path} d={PATH} className="prg" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        {STN.map(([l, t], i) => <g key={i} transform={`translate(${stX(i)},${lanePos(l)})`} className={`stn ${i <= act ? "on" : ""} ${i === act ? "now" : ""}`}><circle r="22" /><text y="6" textAnchor="middle">{i + 1}</text><text y="-32" textAnchor="middle" className="sl">{t}</text></g>)}
        <g transform={`translate(${tok[0]},${tok[1]})`} className="tok"><circle r="11" className="g" /><circle r="6" /></g>
      </svg></div>
      <div className="jr-cap card plain"><span className="pn">{act + 1}</span><div><b>{LANES[STN[act][0]]} · {STN[act][1]}</b><p className="muted">{STN[act][2]}</p></div></div>
    </div>
  );
}

export default function Landing() {
  const { user, loading } = useAuth();
  const [sp, setSp] = useState("");
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const [fixed, setFixed] = useState<string[]>([]);
  const [q, setQ] = useState<number | null>(0);
  useReveal();
  useEffect(() => {
    document.body.classList.add("lpv");
    const f = () => { let c = ""; for (const [id] of NAV) { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top < 180) c = id; } setSp(c); };
    addEventListener("scroll", f, { passive: true }); return () => { removeEventListener("scroll", f); document.body.classList.remove("lpv"); };
  }, []);
  if (loading) return null;
  if (user) return <Navigate to={isStaff(user) ? "/overview" : "/dashboard"} replace />;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const toggle = () => { const d = !dark; setDark(d); document.documentElement.dataset.theme = d ? "dark" : "light"; try { localStorage.setItem("wq_theme", d ? "dark" : "light"); } catch {} };
  const pct = fixed.length * 25, done = pct >= 100;
  const fix = (id: string) => setFixed((f) => (f.includes(id) ? f : [...f, id]));
  const words = ["إجراءاتك،", "بلا", "ثغرات."];
  return (
    <div className="lp">
      <header className="lp-h"><div className="lp-hi">
        <button className="lp-brand" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><Mark s={38} /><span><b>وثّق <i dir="ltr">Wathiq</i></b><small>المساعد الذكي للإجراءات</small></span></button>
        <nav aria-label="التنقل">{NAV.map(([id, t]) => <button key={id} className={sp === id ? "on" : ""} onClick={() => go(id)}>{t}</button>)}</nav>
        <div className="lp-act">
          <button className={`lp-sw ${dark ? "on" : ""}`} onClick={toggle} role="switch" aria-checked={dark} aria-label="الوضع الداكن"><i /></button>
          <Link to="/login" className="btn sm">تسجيل الدخول</Link>
        </div>
      </div></header>

      <section id="play" className="lp-hero">
        <div className="lp-orbs" aria-hidden="true"><i /><i /><i /></div>
        <div className="lp-hero-in">
          <div className="lp-copy">
            <span className="lp-kick"><i />إدارة التميز المؤسسي · KACARE</span>
            <h1>{words.map((w, i) => <span key={i} className={`w ${i === 2 ? "ac" : ""}`} style={{ animationDelay: `${0.1 + i * 0.16}s` }}>{w} </span>)}</h1>
            <p>«وثّق» يفحص دليل إجراءاتك، ويكشف الثغرات قبل أن يراها أحد، ويبني المخطط لك. جرّب بنفسك: أصلح الثغرات الأربع في الوثيقة المجاورة وراقب الجاهزية ترتفع.</p>
            <div className="lp-cta"><Link to="/login" className="btn lg">ابدأ الآن ←</Link><button className="btn ghost lg" onClick={() => go("journey")}>رحلة الإجراء</button></div>
            <ul className="lp-trust"><li>دخول بحساب المدينة</li><li>تتبّع تغييرات Word</li><li>اعتماد المدير فقط</li></ul>
          </div>

          <div className={`pg ${done ? "done" : ""}`} aria-label="جرّب إصلاح الإجراء">
            <div className="pg-doc">
              <div className="pg-h"><Mark s={26} /><b>دليل إجراءات الإجازات</b><Ring p={pct} /></div>
              {FLAWS.map((f) => { const ok = fixed.includes(f.id); return (
                <div key={f.id} className={`pg-row ${ok ? "ok" : "bad"}`}>
                  <span className="tg">{f.tag}</span><span className="tx">{ok ? f.good : f.bad}</span>
                  {ok ? <span className="ck">✓</span> : <button className="pg-fix" onClick={() => fix(f.id)}>{f.fix}</button>}
                </div>); })}
              <div className={`pg-sw ${fixed.includes("dgm") ? "on" : ""}`} aria-hidden="true">
                <svg viewBox="0 0 300 96"><g className="ln">{[0, 1, 2].map((k) => <path key={k} d={`M0 ${k * 32 + 32}H300`} />)}</g>
                  <rect x="206" y="8" width="70" height="20" rx="6" /><rect x="136" y="40" width="70" height="20" rx="6" className="b" /><rect x="66" y="72" width="70" height="20" rx="6" className="c" />
                  <path d="M240 28v12h-70M170 60v12h-34" className="ar" /></svg>
              </div>
              {done && <div className="pg-win" role="status"><b>جاهز للإرسال 🎉</b><span>هذا ما يفعله «وثّق» لكل إجراء.</span></div>}
              {done && <div className="pg-conf" aria-hidden="true">{[...Array(18)].map((_, i) => <i key={i} style={{ ["--x" as any]: `${(i * 37) % 100}%`, ["--d" as any]: `${(i % 6) * 0.08}s`, ["--h" as any]: `${(i * 47) % 360}` }} />)}</div>}
            </div>
            <button className="pg-reset" onClick={() => setFixed([])} disabled={!fixed.length}>↺ أعد التجربة</button>
          </div>
        </div>
        <ul className="lp-vals">{[["تقليل الثغرات", "قبل الاعتماد لا بعده"], ["توحيد الصياغة", "وفق النماذج الرسمية"], ["مراجعة أسرع", "جاهزية معروفة بدقة"]].map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
      </section>

      <section id="journey" className="lp-sec" data-rv>
        <div className="lp-eb">رحلة الإجراء</div><h2>الصفحة نفسها Swimlane: مرّر لترى الإجراء يعبر المسارات</h2>
        <Journey />
      </section>

      <section id="templates" className="lp-sec" data-rv>
        <div className="lp-eb">النماذج المعتمدة</div><h2>ابدأ من الأصل الرسمي</h2>
        <div className="lp-stack">{TPL.map(([t, d, ic], i) => <article key={i} className="lp-tp card" style={{ ["--i" as any]: i }}><span className="lp-ico big"><svg width="34" height="34" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d={ic} /></svg></span><h3>{t}</h3><p className="muted">{d}</p><small>🔒 التنزيل بعد تسجيل الدخول</small></article>)}</div>
      </section>

      <section id="faq" className="lp-sec" data-rv>
        <div className="lp-eb">اسأل وثّق</div><h2>اختر سؤالًا</h2>
        <div className="lp-chat">
          <div className="qs">{FAQ.map(([t], i) => <button key={i} className={q === i ? "on" : ""} onClick={() => setQ(i)}>{t}</button>)}</div>
          <div className="log" aria-live="polite">{q !== null && <><div className="me" key={`q${q}`}>{FAQ[q][0]}</div><div className="bot" key={`a${q}`}><Mark s={26} /><p>{FAQ[q][1]}</p></div></>}</div>
        </div>
      </section>

      <section className="lp-final" data-rv><div><h2>جاهز لأول مسودة؟</h2><p>ادخل بحساب المدينة وابدأ التوثيق.</p></div><Link to="/login" className="btn gold lg">تسجيل الدخول</Link></section>

      <footer className="lp-f"><div><span className="lp-brand"><Mark s={36} /><span><b>وثّق Wathiq</b><small>إدارة التميز المؤسسي</small></span></span><p>منصة تساعد سفراء التميز على توثيق الإجراءات وتدقيقها، وتمنح المختصين وثائق جاهزة للاعتماد.</p></div>
        <div className="lp-fl">{NAV.map(([id, t]) => <button key={id} onClick={() => go(id)}>{t}</button>)}</div><small className="lp-copy2">© 2026 وثّق</small></footer>
    </div>
  );
}
