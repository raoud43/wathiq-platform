import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { api, download } from "../api";
import { Journey, Ring, Spinner, useToast } from "../lib";

const PIPE = [
  { t: "قراءة الملف", l: ["فتح الملف وقراءة هيكله", "استخراج النصوص والجداول", "قراءة المخططات والصور المدمجة", "اكتملت القراءة"] },
  { t: "التدقيق", l: ["مطابقة العناصر المطلوبة", "فحص التنسيق", "رصد النواقص والملاحظات", "صياغة الاقتراحات"] },
  { t: "تحليل التسلسل", l: ["ترتيب الخطوات وربطها منطقيًا", "استخراج الأدوار والمسؤوليات (RACI)", "فحص قاعدة مساءَل واحد لكل خطوة", "اكتمل التحليل"] },
  { t: "بناء المخطط", l: ["بناء مخطط Swimlane", "تجهيز ملف التسليم", "إعداد التقرير"] },
];
const LINES = PIPE.flatMap((p) => p.l);
const TOTAL = LINES.length;
const WL = ["رفع الملف", "التحليل", "المراجعة", "الإرسال"];
const ST_AR: Record<string, string> = { ok: "مستوفى", wv: "مستوفى بتجاهل مبرَّر", no: "غير مستوفى", man: "يدوي" };
const KIND_LOC = (r: any) => (r.kind === "def" ? "defs" : r.si);

function Pipe({ n, live }: { n: number; live: boolean }) {
  let r = n;
  const sc = PIPE.map((p) => { const v = Math.max(0, Math.min(r, p.l.length)); r -= p.l.length; return v; });
  const ni = sc.findIndex((v, i) => v < PIPE[i].l.length);
  return <>{PIPE.map((p, i) => { const c = sc[i] === p.l.length ? "done" : live && i === ni ? "now" : ""; return (
    <div key={i} className={`st ${c}`}><span className="ic">{c === "done" ? "✓" : i + 1}</span><div><b>{p.t}</b>{c === "now" && <div style={{ fontSize: 14 }}>{p.l[sc[i]] || p.l[p.l.length - 1]}…</div>}</div></div>); })}</>;
}

/* ------- رفع الملف ------- */
function Upload() {
  const nav = useNavigate();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const send = async (f?: File | null) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".docx")) return toast("الصيغة المدعومة حاليًا ملف Word بامتداد docx", true);
    setBusy(true);
    try { const fd = new FormData(); fd.append("file", f); const r = await api("/procedures", { form: fd }); nav(`/assistant/${r.version_id}`); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  };
  return (<section>
    <h2>المساعد الذكي</h2><Journey list={WL} cur={0} />
    <div className="split">
      <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); send(e.dataTransfer.files?.[0]); }}>
        <h3>ارفع الدليل الإجرائي</h3><p className="muted">بصيغة .docx</p>
        <div className="field" style={{ maxWidth: 340, margin: "10px auto 0", textAlign: "start" }}><label htmlFor="tsel">النموذج المرجعي</label><select id="tsel"><option>نموذج دليل توثيق الإجراء · v1.2</option></select></div>
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}><button className="btn" disabled={busy} onClick={() => ref.current?.click()}>{busy ? "جارٍ الرفع…" : "اختر ملفًا"}</button><input ref={ref} type="file" accept=".docx" hidden onChange={(e) => send(e.target.files?.[0])} /></div>
        <p className="muted" style={{ fontSize: 12.5, marginTop: 12, textAlign: "center" }}>اسحب الملف وأفلته هنا أو اختره من جهازك · حتى 15 ميجابايت</p>
      </div>
      <div className="card"><h3>ماذا سيحدث بعد الرفع؟</h3>
        {PIPE.map((p, i) => <div key={i} className="row" style={{ flexWrap: "nowrap", marginBottom: 8 }}><span className="ic" style={{ flex: "none" }}>{i + 1}</span>{p.t}</div>)}
        <p className="muted" style={{ fontSize: 13 }}>ستتابع كل مرحلة مباشرة، وتتلقى إشعارًا عند الانتهاء.</p></div>
    </div>
  </section>);
}

/* ------- مستند معلَّم بالتغييرات ------- */
const laneOf = (s: any) => { const i = s.r.indexOf("R"); if (i >= 0) return i; const a = s.r.indexOf("A"); return a >= 0 ? a : 0; };
export function Doc({ v, foc, clean }: { v: any; foc: any; clean: boolean }) {
  const st = v.state, R = st.roles, W = "أضافه المراجع الذكي ووافق عليه السفير";
  const rc = (k: string, i: number) => st.recs.find((x: any) => x.kind === k && x.si === i && x.s === 1);
  const ins = (t: string) => clean ? t : <ins title={W}>{t}</ins>;
  const dl = (t: string) => clean ? null : <><del>{t}</del>{" "}</>;
  const addedDef = (term: string) => st.recs.some((x: any) => x.kind === "def" && x.s === 1 && x.term === term);
  return (
    <div className="paper">
      <div className="row" style={{ justifyContent: "space-between" }}><b>نموذج الدليل الإجرائي · v1.2</b><span className="badge">{clean ? "نسخة نظيفة" : "نسخة معلّمة بالتغييرات"}</span></div>
      <h4>التعاريف والمصطلحات</h4>
      {st.defs.length === 0 ? <p className="muted">لا توجد تعاريف.</p> : st.defs.map((d: any, i: number) => <div key={i}><b>{d[0]}:</b> {addedDef(d[0]) ? ins(d[1]) : d[1]}</div>)}
      <h4>خطوات الإجراء</h4>
      <div className="scroll"><table><tbody><tr><th>الخطوة</th><th>وصف الخطوة</th><th>مسؤولية التنفيذ</th><th>المدة</th></tr>
        {st.steps.map((s: any, i: number) => { const nm = rc("name", i), du = rc("dur", i); return (
          <tr key={i} id={`stp${i}`} className={foc === i ? "hl" : ""}><td>{i + 1}</td><td>{nm ? <>{dl(nm.old)}{ins(s.n)}</> : s.n}</td><td>{R[laneOf(s)]}</td>
            <td>{s.d ? (du ? ins(s.d) : s.d) : <span className="badge bad">غير محددة</span>}</td></tr>); })}</tbody></table></div>
      <h4>مصفوفة الصلاحيات (RACI)</h4>
      <div className="scroll"><table><tbody><tr><th>الخطوة</th>{R.map((r: string, j: number) => <th key={j} className="c">{r}</th>)}</tr>
        {st.steps.map((s: any, i: number) => { const x = rc("raci", i); return (
          <tr key={i}><td>{s.n}</td>{s.r.map((c: string, j: number) => <td key={j} className="c">{x && x.old && c !== x.old[j] ? (clean ? c || "–" : <>{dl(x.old[j] || "–")}{ins(c || "–")}</>) : c || "–"}</td>)}</tr>); })}</tbody></table></div>
      <h4>مخطط الإجراء</h4><div className="dgm" dangerouslySetInnerHTML={{ __html: v.svg }} />
      <p className="muted" style={{ fontSize: 12, margin: "4px 0 0" }}>يُدرج هذا المخطط في موضعه من الدليل داخل ملف Word المحدّث.</p>
    </div>
  );
}

/* ------- بطاقات التوصيات ------- */
function Recs({ v, ed, act, setFoc }: { v: any; ed: boolean; act: (i: number, a: string, x?: any) => Promise<void>; setFoc: (f: any) => void }) {
  const [skip, setSkip] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [vals, setVals] = useState<Record<number, string>>({});
  const st = v.state;
  if (!st.recs.length) return <div className="card muted">لم يجد المراجع الذكي ملاحظات. الدليل مستوفٍ للفحص الآلي.</div>;
  return <>{st.recs.map((x: any, i: number) => (
    <div className="rec" key={i} style={{ borderTop: `4px solid ${x.c}` }}>
      <div className="row" style={{ justifyContent: "space-between" }}><span className="badge" style={{ borderColor: x.c }}>{x.k}</span>{x.s ? <span className={`badge ${x.s === 1 ? "ok" : ""}`}>{x.s === 1 ? "تم تطبيق الاقتراح" : "تم التجاهل"}</span> : null}</div>
      <p style={{ marginTop: 8 }}>{x.t}</p>
      <details className="why"><summary>لماذا اقترح الوكيل هذا؟</summary><p>{x.why}</p></details>
      <button className="loc" onClick={() => { setFoc(KIND_LOC(x)); document.getElementById(x.kind === "def" ? "defs" : `stp${x.si}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>الموضع: {x.ll}</button>
      {x.s ? <>{x.s === 2 && x.sr && <p className="muted" style={{ fontSize: 13, margin: "6px 0" }}>سبب التجاهل: {x.sr}</p>}{ed && <button className="btn sm ghost" onClick={() => act(i, "undo")}>تراجع</button>}</>
        : !ed ? null : skip === i ? <>
          <label className="muted" style={{ fontSize: 13 }} htmlFor="skr">سبب التجاهل (مطلوب، يظهر للمختص في التقرير)</label>
          <textarea id="skr" placeholder="مثال: الخطوة معتمدة هكذا في النظام الحالي" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="row"><button className="btn sm" onClick={async () => { await act(i, "skip", { reason }); setSkip(null); setReason(""); }}>تأكيد التجاهل</button><button className="btn sm ghost" onClick={() => setSkip(null)}>إلغاء</button></div></>
        : <>
          <label className="muted" style={{ fontSize: 13 }} htmlFor={`r${i}`}>الاقتراح (قابل للتعديل)</label>
          <textarea id={`r${i}`} value={vals[i] ?? x.v} onChange={(e) => setVals({ ...vals, [i]: e.target.value })} />
          <div className="row"><button className="btn sm" onClick={() => act(i, "accept", { value: vals[i] && vals[i] !== x.v ? vals[i] : "" })}>تطبيق الاقتراح</button><button className="btn sm ghost" onClick={() => { setSkip(i); setReason(""); }}>تجاهل</button></div></>}
    </div>))}</>;
}

/* ------- المصفوفة والمخطط ------- */
const NEXT: Record<string, string> = { "": "R", R: "A", A: "C", C: "I", I: "" };
function Raci({ v, ed, onSet, hl, setHl }: any) {
  const st = v.state;
  const bad = st.steps.filter((s: any) => s.r.filter((c: string) => c === "A").length !== 1);
  return (<>
    <div className="row" style={{ marginBottom: 8 }}>{bad.length ? bad.map((s: any, i: number) => <span key={i} className="badge bad">«{s.n}»: {s.r.includes("A") ? "أكثر من مساءَل" : "لا يوجد مساءَل"} A</span>) : <span className="badge ok">كل خطوة لها مساءَل A واحد</span>}</div>
    <div className="scroll"><table><tbody><tr><th>الخطوة</th>{st.roles.map((r: string, j: number) => <th key={j} className={`c ${hl.r === j ? "hl" : ""}`}><button className="tab" onClick={() => setHl({ ...hl, r: hl.r === j ? -1 : j })}>{r}</button></th>)}</tr>
      {st.steps.map((s: any, i: number) => <tr key={i} className={hl.s === i ? "hl" : ""}><td><button className="tab" onClick={() => setHl({ ...hl, s: hl.s === i ? -1 : i })}>{s.n}</button></td>
        {s.r.map((c: string, j: number) => <td key={j} className="c"><button className={`raci ${c}`} disabled={!ed} onClick={() => onSet(i, j, NEXT[c])} aria-label={`${st.roles[j]}: ${c || "فارغ"}`}>{c || "–"}</button></td>)}</tr>)}</tbody></table></div>
    <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>{ed ? "انقر الرمز لتغييره (R ← A ← C ← I ← فارغ). " : ""}انقر اسم خطوة أو دور لإبرازه.</p></>);
}

function Check({ v }: { v: any }) {
  const ck = v.check;
  return (<div className="card"><div className="row" style={{ flexWrap: "nowrap", marginBottom: 12 }}><Ring p={ck.pct / 100} sz={84} /><div><b>قائمة الفحص وفق «نموذج فحص الدليل الإجرائي» v1.1</b><div className="muted">البنود التي يتحقق منها المختص يدويًا لا تمنع الإرسال.</div></div></div>
    <div className="scroll"><table><tbody><tr><th>#</th><th>بند الفحص</th><th>النتيجة</th><th>ملاحظة</th></tr>
      {ck.items.map((x: any, i: number) => x.head ? <tr key={i}><td colSpan={4} style={{ background: "#f1f6f9", fontWeight: 700, color: "#00324f" }}>{x.id}. {x.t}</td></tr> :
        <tr key={i}><td className="c" dir="ltr">{x.id}</td><td>{x.t}</td><td><span className={`cs ${x.s}`}>{ST_AR[x.s]}</span></td><td className="muted" style={{ fontSize: 13 }}>{x.d}</td></tr>)}</tbody></table></div></div>);
}

/* ------- الصفحة ------- */
export default function Studio() {
  const { vid } = useParams();
  if (!vid) return <Upload />;
  return <Work vid={vid} />;
}

function Work({ vid }: { vid: string }) {
  const nav = useNavigate();
  const toast = useToast();
  const [v, setV] = useState<any>(null);
  const [tab, setTab] = useState(0);
  const [foc, setFoc] = useState<any>(null);
  const [clean, setClean] = useState(false);
  const [hl, setHl] = useState({ s: -1, r: -1 });
  const [zoom, setZoom] = useState(1);
  const [send, setSend] = useState(false);
  const [vsdx, setVsdx] = useState(false);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);
  const timer = useRef<any>();
  const load = async () => { try { const r = await api(`/versions/${vid}`); setV(r); if (r.status === "analyzing") timer.current = setTimeout(load, 2000); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { setV(null); load(); return () => clearTimeout(timer.current); }, [vid]);
  useEffect(() => { if (v?.status === "analyzing") { const t = setInterval(() => setN((x) => Math.min(x + 1, TOTAL - 1)), 1400); return () => clearInterval(t); } }, [v?.status]);
  if (!v) return <Spinner />;
  const dl = (p: string) => download(p).catch((e) => toast(e.message, true));

  if (v.status === "analyzing") return (<section><h2>المساعد الذكي</h2><Journey list={WL} cur={1} />
    <div className="card"><div className="row" style={{ justifyContent: "space-between" }}><div className="row" style={{ flexWrap: "nowrap" }}><svg width="44" height="44" aria-hidden="true"><use href="#mark" /></svg><h3 style={{ margin: 0 }}>الوكيل يعمل على «{v.file_name}»</h3></div><Ring p={n / TOTAL} /></div>
      <div className="pipe"><div><Pipe n={n} live /></div><div className="log" role="log" aria-live="polite" style={{ maxHeight: 320, overflow: "auto" }}>{LINES.slice(0, n).map((l, i) => <div key={i}><span style={{ color: "#00aeef" }}>{(i * 0.5).toFixed(1)} ث</span> · {l}</div>)}</div></div>
      <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>الوكيل يقترح فقط، والقرار النهائي لك ولإدارة التميز.</p></div></section>);

  if (v.status === "failed") return (<section><h2>المساعد الذكي</h2><div className="card" style={{ borderTop: "5px solid var(--red)" }}><h3>تعذّر تحليل الدليل</h3><p>{v.error}</p>
    <div className="row"><button className="btn" onClick={async () => { await api(`/versions/${vid}/retry`, { method: "POST" }); setN(0); setV({ ...v, status: "analyzing" }); setTimeout(load, 1500); }}>إعادة المحاولة</button><button className="btn ghost" onClick={() => nav("/assistant")}>رفع ملف آخر</button></div></div></section>);

  const st = v.state, ck = v.check, ed = v.editable, ps = v.proc_status;
  const done = st.recs.filter((r: any) => r.s).length, ok = ck.can_submit;
  const sent = ["submitted", "recommended", "approved"].includes(ps);
  const cur = sent ? 4 : ok ? 3 : 2;
  const act = async (i: number, a: string, x: any = {}) => { try { setV(await api(`/versions/${vid}/recs/${i}/${a}`, { method: "POST", body: x })); } catch (e: any) { toast(e.message, true); throw e; } };
  const setCell = async (si: number, ri: number, val: string) => { try { setV(await api(`/versions/${vid}/raci`, { method: "PATCH", body: { si, ri, val } })); } catch (e: any) { toast(e.message, true); } };
  const bulk = async () => { for (let i = 0; i < st.recs.length; i++) if (!st.recs[i].s && st.recs[i].kind !== "note") { try { await act(i, "accept"); } catch { /* تابع */ } } };
  const submit = async () => { setBusy(true); try { await api(`/versions/${vid}/submit`, { body: { attach_vsdx: vsdx } }); toast("وصل الدليل إلى إدارة التميز"); nav("/procedures"); } catch (e: any) { toast(e.message, true); setBusy(false); } };
  const pending = st.recs.filter((r: any) => !r.s).length;
  return (<section>
    <h2>المساعد الذكي</h2><Journey list={WL} cur={cur} />
    {ps === "returned" && <div className="card" style={{ borderTop: "5px solid var(--red)", marginBottom: 16 }}><b>أعاد المختص الدليل لك للتعديل</b><p style={{ margin: "6px 0 0" }}>راجع سبب الإعادة في الإشعارات، ثم عدّل وأعد الإرسال.</p></div>}
    {sent && <div className="card" style={{ borderTop: "5px solid var(--blue)", marginBottom: 16 }}><div className="row"><b>أُرسل إلى إدارة التميز المؤسسي</b><span className={`badge ${ps === "approved" ? "ok" : ""}`}>{ps === "approved" ? "معتمد" : ps === "recommended" ? "معتمد فنيًا" : "قيد المراجعة"}</span></div><p className="muted" style={{ marginTop: 8 }}>{ps === "approved" ? "اعتُمد الدليل رسميًا." : "ستتغير الحالة هنا فور أن يتخذ المختص إجراءً."}</p></div>}
    {ok && !sent && <div className="card cele"><svg width="64" height="64" aria-hidden="true"><use href="#mark" /></svg><div><h3 style={{ margin: 0 }}>اكتملت الحلقة</h3><div className="muted">عولجت كل الملاحظات، والدليل جاهز للإرسال إلى إدارة التميز.</div></div></div>}
    {!ok && !sent && <div className="hint" style={{ margin: "0 0 14px" }}>{pending > 0 ? `${pending} ملاحظات تنتظر قرارك. ابدأ بالتنبيه الأحمر لأنه الأهم.` : "بقي بند يمنع الإرسال. افتح قائمة الفحص وراجع البنود غير المستوفاة."}</div>}
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="row" style={{ flexWrap: "nowrap", marginBottom: 12 }}><Ring p={ck.pct / 100} sz={84} lab={`${ck.pct}%`} /><div><b>{v.title}</b><div className="muted">عولج {done} من {st.recs.length} ملاحظات · {v.file_name}</div></div></div>
      <div className="row">
        {ed && <button className={`btn sm ${ok ? "gold" : ""}`} disabled={!ok} onClick={() => setSend(true)}>إرسال لإدارة التميز</button>}
        <button className="btn sm ghost" onClick={() => dl(`/versions/${vid}/doc.docx`)}>تحميل الدليل المحدّث <bdi dir="ltr">.docx</bdi></button>
        <button className="btn sm ghost" onClick={() => dl(`/versions/${vid}/doc.docx?marked=1`)}>نسخة بتتبع التغييرات</button>
        <button className="btn sm ghost" onClick={() => dl(`/versions/${vid}/report.pdf`)}>تقرير الجاهزية <bdi dir="ltr">.pdf</bdi></button>
        <button className="btn sm ghost" onClick={() => dl(`/versions/${vid}/diagram.png`)}>المخطط <bdi dir="ltr">.png</bdi></button>
        <button className="btn sm ghost" onClick={() => dl(`/versions/${vid}/diagram.vsdx`)}>مخطط Visio <bdi dir="ltr">.vsdx</bdi></button>
        {!ok && !sent && <span className="muted" style={{ fontSize: 13 }}>يتاح الإرسال بعد معالجة كل الملاحظات وضبط A</span>}
      </div>
    </div>
    <div className="tabs">{["التوصيات والمستند", "RACI وSwimlane", "قائمة الفحص"].map((t, i) => <button key={i} className={`tab ${tab === i ? "on" : ""}`} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && <>
      <div className="hint" style={{ margin: "0 0 12px" }}>كل اقتراح تقبله يُكتب في الوثيقة بنظام تتبّع التغييرات، وتنزل الوثيقة بصيغة Word بعد الإرسال.</div>
      {ed && pending > 0 && <div className="row" style={{ marginBottom: 12 }}><button className="btn sm ghost" onClick={bulk}>اعتماد كل الاقتراحات المناسبة</button></div>}
      <div className="split"><div><Recs v={v} ed={ed} act={act} setFoc={setFoc} /></div>
        <div><div className="row" style={{ marginBottom: 8 }}><button className={`btn sm ${clean ? "ghost" : ""}`} onClick={() => setClean(false)}>معلّمة بالتغييرات</button><button className={`btn sm ${clean ? "" : "ghost"}`} onClick={() => setClean(true)}>نسخة نظيفة</button></div><Doc v={v} foc={foc} clean={clean} /></div></div></>}
    {tab === 1 && <>
      <div className="card" style={{ marginBottom: 16 }}><Raci v={v} ed={ed} onSet={setCell} hl={hl} setHl={setHl} /></div>
      <div className="card"><div className="row" style={{ marginBottom: 10 }}><button className="btn sm ghost" onClick={() => setZoom(Math.max(.6, zoom - .2))} aria-label="تصغير">−</button><button className="btn sm ghost" onClick={() => setZoom(Math.min(2, zoom + .2))} aria-label="تكبير">+</button></div>
        <div className="dgm" style={{ overflow: "auto" }}><div style={{ width: `${zoom * 100}%` }} dangerouslySetInnerHTML={{ __html: v.svg }} /></div></div></>}
    {tab === 2 && <Check v={v} />}
    {send && createPortal(<div id="ovl" style={{ position: "fixed", inset: 0, zIndex: 50, background: "#00324f88", display: "grid", placeItems: "center", padding: 16 }} onClick={() => setSend(false)}>
      <div className="card" style={{ maxWidth: 480, width: "100%" }} role="dialog" aria-label="إرسال" onClick={(e) => e.stopPropagation()}>
        <h3>إرسال إلى إدارة التميز</h3><p>سيصل الدليل مع تقرير الجاهزية ({ck.pct}%) وسجل كل ما فعلته إلى مختصي التميز، ويُجمَّد التعديل حتى يصلك القرار.</p>
        {pending > 0 && <p style={{ color: "var(--orange)", fontWeight: 700 }}>لديك {pending} توصية لم تبتّ فيها.</p>}
        <label className="muted" style={{ display: "flex", gap: 8, margin: "10px 0" }}><input type="checkbox" checked={vsdx} onChange={(e) => setVsdx(e.target.checked)} /> إرفاق مخطط Visio <bdi dir="ltr">.vsdx</bdi> بقالب الإدارة مع الدليل</label>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn ghost" onClick={() => setSend(false)}>رجوع</button><button className="btn gold" disabled={busy} onClick={submit}>تأكيد الإرسال</button></div></div></div>, document.body)}
  </section>);
}
