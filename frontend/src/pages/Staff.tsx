import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, download } from "../api";
import { useAuth } from "../auth";
import { Bar, Empty, Greet, Journey, ROLE_AR, SUB_AR, Spinner, Stg4, fmtDT, fmtDate, useToast } from "../lib";
import { Doc } from "./Studio";

const CHK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>;
const SJ = ["الاستلام", "الفحص", "الاعتماد الفني", "الاعتماد النهائي"];
const since = (h: number) => (h < 1 ? "وصل الآن" : `منذ ${h} ساعة`);

export function Overview() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [st, setSt] = useState<any>(null);
  const [inb, setInb] = useState<any[] | null>(null);
  useEffect(() => { api("/stats").then(setSt); api("/inbox").then(setInb); }, []);
  if (!st || !inb) return <Spinner />;
  const mg = user!.role === "manager";
  const k: [string, any, string][] = [["قيد المراجعة", st.pending, "#f78e1e"], ["جاهزة للاعتماد", st.recommended, "#007dc5"], ["معتمدة", st.approved, "#37b550"], ["معدل الجاهزية عبر الإدارات", st.avg_pct + "%", "#00324f"]];
  return (<section>
    <Greet name={user!.name} sub={mg ? "نظرة عامة على الإجراءات وما ينتظر قرارك" : "نظرة عامة على الطلبات والمهام"} />
    <div className="stats">{k.map((s, i) => <div key={i} className="stt" style={{ borderTop: `3px solid ${s[2]}` }}><b>{s[1]}</b><span>{s[0]}</span></div>)}</div>
    <div className="grid2">
      <div><h3 className="h3">جاهزية الإدارات</h3>{st.depts.length ? st.depts.map((d: any, i: number) => <Bar key={i} n={d.name} v={d.pct} />) : <p className="muted">لا بيانات بعد. ستظهر عند وصول أول طلب.</p>}</div>
      <div><h3 className="h3">{mg ? "يحتاج قرارك" : "مهامك الآن"}</h3>
        {inb.length ? inb.map((i) => <div className="tk" key={i.id}><div><b>{i.title}</b><div className="muted" style={{ fontSize: 13 }}>{i.dept || i.owner} · {since(i.since)}</div></div><button className="btn sm ghost" onClick={() => nav(`/inbox/${i.id}`)}>فتح</button></div>) : <p className="muted">لا توجد مهام معلقة الآن.</p>}</div>
    </div>
    {mg ? <div className="grid3">
      <div><h3 className="h3">متوسط جاهزية الطلبات</h3><div className="big">{st.avg_pct} <small>%</small></div></div>
      <div><h3 className="h3">سرعة إنجاز الطلبات</h3><div className="big">{st.avg_hours} <small>ساعة</small></div><p className="muted" style={{ margin: "0 0 8px" }}>متوسط الرد مقابل المستهدف (48 ساعة)</p><div className="bar"><i style={{ width: `${Math.min(100, st.avg_hours / 48 * 100)}%`, background: "var(--green)" }} /></div></div>
      <div><h3 className="h3">ملخص الحوكمة</h3><ul className="gv"><li>{CHK}<span>{st.approved} إجراءات معتمدة، باسم المعتمد وتاريخه</span></li><li>{CHK}<span>لا يُرسل دليل قبل ضبط مساءَل واحد لكل خطوة</span></li><li className={st.late ? "w" : ""}>{CHK}<span>{st.late ? `${st.late} طلبات تجاوزت 48 ساعة` : "لا طلبات متأخرة عن 48 ساعة"}</span></li></ul></div></div>
      : <p className="muted" style={{ marginTop: 26 }}>مؤشرات سرعة الإنجاز وملخص الحوكمة تظهر لمدير التميز المؤسسي.</p>}
  </section>);
}

export function Inbox() {
  const nav = useNavigate();
  const [rows, setRows] = useState<any[] | null>(null);
  const [fs, setFs] = useState("");
  const [fd, setFd] = useState("");
  useEffect(() => { const l = () => api("/archive").then(setRows); l(); const t = setInterval(l, 10000); return () => clearInterval(t); }, []);
  if (!rows) return <Spinner />;
  const depts = [...new Set(rows.map((r) => r.dept).filter(Boolean))];
  const list = rows.filter((r) => (!fs || r.status === fs) && (!fd || r.dept === fd));
  return (<section><h2>الوارد وطلبات الاعتماد</h2>
    <div className="row fl">
      <label className="fsel"><span>الحالة</span><select value={fs} onChange={(e) => setFs(e.target.value)}><option value="">كل الحالات</option>{Object.entries(SUB_AR).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></label>
      <label className="fsel"><span>الإدارة</span><select value={fd} onChange={(e) => setFd(e.target.value)}><option value="">كل الإدارات</option>{depts.map((d) => <option key={d}>{d}</option>)}</select></label></div>
    <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table className="q"><tbody>
      <tr><th>الوثيقة</th><th>السفير والإدارة</th><th>المرحلة</th><th>الحالة</th><th>المدة (48 ساعة)</th></tr>
      {list.map((i) => { const act = ["pending", "recommended"].includes(i.status), pc = Math.min(100, Math.round(i.since / 48 * 100)), [lab, cls] = SUB_AR[i.status]; return (
        <tr key={i.id} tabIndex={0} onClick={() => nav(`/inbox/${i.id}`)} onKeyDown={(e) => e.key === "Enter" && nav(`/inbox/${i.id}`)} style={{ cursor: "pointer" }}>
          <td><b>{i.title}</b></td><td><div>{i.owner}</div><div className="muted" style={{ fontSize: 13 }}>{i.dept}</div></td><td><Stg4 s={i.status} /></td><td><span className={`badge ${cls}`}>{lab}</span></td>
          <td>{act ? <div className="row" style={{ flexWrap: "nowrap" }}><div className="bar" style={{ width: 110 }}><i style={{ width: `${pc}%`, background: pc > 70 ? "var(--orange)" : "var(--blue)" }} /></div><span className="muted" style={{ fontSize: 13 }}>{i.since < 1 ? "الآن" : i.since + " س"}</span></div> : <span className="muted">—</span>}</td></tr>); })}
      {!list.length && <tr><td colSpan={5} className="muted" style={{ padding: 24 }}>لا طلبات مطابقة.</td></tr>}</tbody></table></div></div></section>);
}

export function Detail() {
  const { sid } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [d, setD] = useState<any>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api(`/submissions/${sid}`).then(setD).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, [sid]);
  if (!d) return <Spinner />;
  const mg = user!.role === "manager", v = d.version, st = v.state;
  const cur = d.status === "pending" ? 1 : d.status === "recommended" ? 2 : d.status === "approved" ? 4 : 1;
  const [lab, cls] = SUB_AR[d.status];
  const dl = (p: string) => download(p).catch((e) => toast(e.message, true));
  const decide = async (action: string) => {
    setBusy(true);
    try { await api(`/submissions/${sid}/decide`, { body: { action, note } }); toast(action === "return" ? "أُعيد للسفير" : action === "approve" ? "اعتُمد نهائيًا" : "رُفع للاعتماد النهائي"); nav("/inbox"); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  };
  return (<section>
    <button className="btn sm ghost" onClick={() => nav("/inbox")}>← الوارد</button>
    <h2 style={{ marginTop: 12 }}>{d.title}</h2>
    <div className="muted" style={{ margin: "-6px 0 12px" }}>{d.owner} · {d.dept} · <span className={`badge ${cls}`}>{lab}</span> · جاهزية {d.pct}%</div>
    <Journey list={SJ} cur={cur} />
    <div className="split">
      <div className="card"><h3>نتائج الوكيل</h3>
        <div className="row" style={{ marginBottom: 10 }}><span className="badge ok">{st.recs.filter((x: any) => x.s === 1).length} من {st.recs.length} توصيات طُبّقت</span></div>
        {st.recs.map((x: any, i: number) => <div className="rec" key={i} style={{ padding: 10 }}><span className="badge" style={{ borderColor: x.c }}>{x.k}</span> {x.s === 1 ? <span className="badge ok">طُبّقت</span> : x.s === 2 ? <span className="badge">تُجوهلت</span> : <span className="badge bad">لم تُعالج</span>}<p style={{ marginTop: 6 }}>{x.t}</p>{x.s === 2 && <p className="muted" style={{ fontSize: 13, margin: 0 }}>سبب التجاهل: {x.sr}</p>}</div>)}</div>
      <Doc v={v} foc={null} clean={false} /></div>
    <div className="card" style={{ marginTop: 16 }}><h3>الملفات</h3><div className="row">
      <button className="btn sm ghost" onClick={() => dl(`/versions/${d.version_id}/doc.docx`)}>الدليل النظيف <bdi dir="ltr">.docx</bdi></button>
      <button className="btn sm ghost" onClick={() => dl(`/versions/${d.version_id}/doc.docx?marked=1`)}>نسخة بتتبع التغييرات</button>
      {d.include_vsdx && <button className="btn sm ghost" onClick={() => dl(`/versions/${d.version_id}/diagram.vsdx`)}>مخطط Visio <bdi dir="ltr">.vsdx</bdi></button>}
      <button className="btn sm ghost" onClick={() => dl(`/versions/${d.version_id}/original.docx`)}>الملف الأصلي</button>
      <button className="btn sm ghost" onClick={() => dl(`/versions/${d.version_id}/report.pdf`)}>تقرير الجاهزية <bdi dir="ltr">.pdf</bdi></button></div></div>
    <div className="card" style={{ marginTop: 16 }}><h3>القرار</h3>
      {d.can_decide ? <>
        <label htmlFor="nt" className="muted">ملاحظات فنية للسفير (مطلوبة عند الإعادة)</label>
        <textarea id="nt" className="ta" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="row" style={{ marginTop: 10 }}>
          {!mg && d.status === "pending" && <button className="btn" disabled={busy} onClick={() => decide("recommend")}>اعتماد فني / رفع للاعتماد النهائي</button>}
          {mg && <button className="btn gold" disabled={busy} onClick={() => decide("approve")}>اعتماد نهائي رسمي</button>}
          <button className="btn ghost" disabled={busy} onClick={() => decide("return")}>إعادة للسفير للتعديل</button></div>
        <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>{d.status === "recommended" ? "اعتُمد فنيًا، وهو بانتظار الاعتماد النهائي." : mg ? "بصفتك مديرًا، يمكنك الاعتماد النهائي مباشرة." : "الاعتماد النهائي الرسمي من صلاحية مدير التميز المؤسسي."}</p></>
        : <span className={`badge ${cls}`}>{lab}</span>}
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>سجل الإجراءات</h3><ul className="lt">
      {[...d.events.map((e: any) => ({ t: e.text, at: e.at }))].map((e, i) => <li key={i}><b>{e.t}</b><span className="muted" dir="ltr"> {fmtDT(e.at)}</span></li>)}</ul>
      {d.notes.map((n: any) => <p key={n.id} className="muted" style={{ fontSize: 13 }}>{n.by} ({ROLE_AR[n.role]}): {n.text || "—"}</p>)}</div>
  </section>);
}

export function Archive() {
  const toast = useToast();
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [fd, setFd] = useState("");
  const [fs, setFs] = useState("");
  useEffect(() => { api("/archive").then(setRows); }, []);
  if (!rows) return <Spinner />;
  const depts = [...new Set(rows.map((r) => r.dept).filter(Boolean))];
  const l = rows.filter((r) => (!q || (r.title + r.owner).includes(q)) && (!fd || r.dept === fd) && (!fs || r.status === fs));
  return (<section><h2>الأرشيف والتقارير</h2>
    <div className="fg" style={{ marginBottom: 12 }}>
      <div className="field"><label htmlFor="aq">بحث بالوثيقة أو السفير</label><input id="aq" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="field"><label htmlFor="ad">الإدارة</label><select id="ad" value={fd} onChange={(e) => setFd(e.target.value)}><option value="">الكل</option>{depts.map((d) => <option key={d}>{d}</option>)}</select></div>
      <div className="field"><label htmlFor="as">الحالة</label><select id="as" value={fs} onChange={(e) => setFs(e.target.value)}><option value="">الكل</option>{Object.entries(SUB_AR).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div></div>
    <div className="row" style={{ marginBottom: 12 }}><button className="btn sm ghost" onClick={() => download("/archive.csv").catch((e) => toast(e.message, true))}>تصدير CSV</button><span className="muted" style={{ fontSize: 13 }}>{l.length} سجل</span></div>
    <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table><tbody>
      <tr><th>الوثيقة</th><th>السفير</th><th>الإدارة</th><th>الحالة</th><th>الجاهزية</th><th>تاريخ الإرسال</th><th>تاريخ القرار</th></tr>
      {l.map((i) => <tr key={i.id}><td><b>{i.title}</b></td><td>{i.owner}</td><td>{i.dept}</td><td><span className={`badge ${SUB_AR[i.status][1]}`}>{SUB_AR[i.status][0]}</span></td><td>{i.pct}%</td><td dir="ltr" style={{ textAlign: "start" }}>{fmtDate(i.submitted_at)}</td><td dir="ltr" style={{ textAlign: "start" }}>{fmtDate(i.decided_at)}</td></tr>)}
      {!l.length && <tr><td colSpan={7} className="muted" style={{ padding: 20 }}>لا سجلات مطابقة.</td></tr>}</tbody></table></div></div></section>);
}

export function Team() {
  const toast = useToast();
  const [inv, setInv] = useState<any[] | null>(null);
  const [amb, setAmb] = useState<any[] | null>(null);
  const [role, setRole] = useState("ambassador");
  const [dept, setDept] = useState("");
  const [max, setMax] = useState(10);
  const load = () => { api("/invites").then(setInv); api("/ambassadors").then(setAmb); };
  useEffect(load, []);
  if (!inv || !amb) return <Spinner />;
  const mk = async () => { try { await api("/invites", { body: { role, dept, max_uses: max } }); toast("أُنشئ رمز الدعوة"); load(); } catch (e: any) { toast(e.message, true); } };
  const copy = (c: string) => { navigator.clipboard?.writeText(c).then(() => toast("نُسخ الرمز")).catch(() => toast(c)); };
  return (<section><h2>رموز الدعوة والسفراء</h2>
    <div className="card" style={{ marginBottom: 18 }}><h3>إنشاء رمز دعوة جديد</h3>
      <div className="fg">
        <div className="field"><label htmlFor="ivr">الدور</label><select id="ivr" value={role} onChange={(e) => setRole(e.target.value)}><option value="ambassador">سفير تميز</option><option value="specialist">مختص تميز مؤسسي</option><option value="manager">مدير التميز المؤسسي</option></select></div>
        <div className="field"><label htmlFor="ivd">الإدارة / الوحدة</label><input id="ivd" value={dept} onChange={(e) => setDept(e.target.value)} /></div>
        <div className="field"><label htmlFor="ivm">الحد الأقصى للاستخدام</label><input id="ivm" type="number" min={1} max={100} dir="ltr" value={max} onChange={(e) => setMax(+e.target.value)} /></div></div>
      <button className="btn" onClick={mk}>إنشاء الرمز</button></div>
    <div className="card" style={{ padding: 0, overflow: "hidden", marginBottom: 26 }}><div className="scroll"><table><tbody>
      <tr><th>الرمز</th><th>الدور</th><th>الإدارة</th><th>الاستخدام</th><th>الحالة</th><th></th></tr>
      {inv.map((c) => <tr key={c.id}><td dir="ltr" style={{ textAlign: "start" }}><b>{c.code}</b></td><td>{ROLE_AR[c.role]}</td><td>{c.dept || "—"}</td>
        <td><div className="row" style={{ flexWrap: "nowrap" }}><div className="bar" style={{ width: 80 }}><i style={{ width: `${Math.min(100, c.uses / c.max_uses * 100)}%` }} /></div><span dir="ltr" className="muted" style={{ fontSize: 13 }}>{c.uses} / {c.max_uses}</span></div></td>
        <td><span className={`badge ${c.active ? "ok" : "bad"}`}>{c.active ? "فعّال" : "منتهٍ / موقوف"}</span></td>
        <td><div className="row" style={{ flexWrap: "nowrap", gap: 6 }}><button className="btn sm ghost" onClick={() => copy(c.code)}>نسخ</button>{c.active && <button className="btn sm ghost" onClick={async () => { await api(`/invites/${c.id}/disable`, { method: "POST" }); load(); }}>إيقاف</button>}</div></td></tr>)}
      {!inv.length && <tr><td colSpan={6} className="muted" style={{ padding: 20 }}>لا رموز بعد. أنشئ أول رمز أعلاه.</td></tr>}</tbody></table></div></div>
    <h3 className="h3">السفراء المسجلون</h3>
    <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table><tbody>
      <tr><th>الاسم</th><th>الإدارة / الوحدة</th><th>منذ</th><th>الحساب</th><th></th></tr>
      {amb.map((a) => <tr key={a.id}><td><b>{a.name}</b></td><td>{a.dept}</td><td dir="ltr" style={{ textAlign: "start" }}>{fmtDate(a.since)}</td><td><span className={`badge ${a.active ? "ok" : "bad"}`}>{a.active ? "نشط" : "موقوف"}</span></td>
        <td><button className="btn sm ghost" onClick={async () => { try { await api(`/users/${a.id}/active`, { body: { active: !a.active } }); load(); } catch (e: any) { toast(e.message, true); } }}>{a.active ? "إيقاف الحساب" : "تفعيل الحساب"}</button></td></tr>)}
      {!amb.length && <tr><td colSpan={5} className="muted" style={{ padding: 20 }}>لا سفراء مسجلون بعد.</td></tr>}</tbody></table></div></div></section>);
}
