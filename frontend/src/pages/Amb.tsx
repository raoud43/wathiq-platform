import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, download } from "../api";
import { isStaff, useAuth } from "../auth";
import { Bar, Empty, Greet, Icn, ROLE_AR, Spinner, fmtDT, fmtDate, pStatus, useToast } from "../lib";

const IC = {
  d: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/>', n: '<path d="M4 5h16v11H9l-5 4z"/>', x: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
};
const TPL = "نموذج دليل توثيق الإجراء";

function Row({ p, full }: { p: any; full: boolean }) {
  const nav = useNavigate();
  const toast = useToast();
  const [dl, setDl] = useState(false);
  const [del, setDel] = useState(false);
  const [lab, cls] = pStatus(p);
  const go = () => nav(`/assistant/${p.version_id}`);
  const dd = (path: string) => download(path).catch((e) => toast(e.message, true));
  const cont = ["reviewing", "returned", "analyzing", "failed"].includes(p.status) && p.pct < 100 || p.status === "returned";
  const send = p.status === "reviewing" && p.pct >= 100;
  const files = p.ready && ["reviewing", "returned", "submitted", "recommended", "approved"].includes(p.status);
  return (<>
    <tr>
      <td><b>{p.title}</b>{p.error && <div className="muted" style={{ fontSize: 13, color: "var(--red)" }}>{p.error}</div>}</td>
      <td className="muted">{TPL}</td>
      {full && <td dir="ltr" className="c">v{p.vn}</td>}
      <td><div className="row" style={{ flexWrap: "nowrap" }}><div className="bar" style={{ width: 90 }}><i style={{ width: `${p.pct}%`, background: p.pct >= 100 ? "var(--green)" : "var(--blue)" }} /></div><b style={{ fontSize: 13 }}>{p.pct}%</b></div></td>
      <td><span className={`badge ${cls}`}>{lab}</span></td>
      {full && <td dir="ltr" style={{ textAlign: "start" }} className="muted">{fmtDate(p.updated_at)}</td>}
      <td className="act"><div className="acts">
        {send ? <button className="btn sm gold" onClick={go}>إرسال</button> : cont ? <button className="btn sm" onClick={go}>متابعة</button> : <button className="btn sm ghost" onClick={go}>فتح</button>}
        {files && <button className="ib2" title="تنزيل الملفات" aria-label="تنزيل الملفات" onClick={() => setDl(!dl)}><Icn s={16} d={IC.d} /></button>}
        {full && ["reviewing", "returned", "failed", "analyzing"].includes(p.status) && <button className="ib2 dn" title="حذف" aria-label="حذف" onClick={() => setDel(true)}><Icn s={16} d={IC.x} /></button>}
      </div></td>
    </tr>
    {dl && <tr><td colSpan={full ? 7 : 5} className="pnote"><div className="row"><button className="btn sm ghost" onClick={() => dd(`/versions/${p.version_id}/doc.docx`)}>الدليل المحدّث .docx</button><button className="btn sm ghost" onClick={() => dd(`/versions/${p.version_id}/doc.docx?marked=1`)}>نسخة بتتبع التغييرات</button><button className="btn sm ghost" onClick={() => dd(`/versions/${p.version_id}/report.pdf`)}>تقرير الجاهزية .pdf</button></div></td></tr>}
    {del && <tr><td colSpan={full ? 7 : 5} className="pnote"><div className="row"><b>حذف «{p.title}» نهائيًا؟</b><button className="btn sm" onClick={async () => { try { await api(`/procedures/${p.id}`, { method: "DELETE" }); toast("حُذف الدليل"); (window as any).__reload?.(); } catch (e: any) { toast(e.message, true); } setDel(false); }}>تأكيد الحذف</button><button className="btn sm ghost" onClick={() => setDel(false)}>إلغاء</button></div></td></tr>}
  </>);
}

function useProcs() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = () => api("/procedures").then(setRows);
  useEffect(() => { load(); (window as any).__reload = load; const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  return rows;
}

export function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const rows = useProcs();
  if (!rows) return <Spinner />;
  if (isStaff(user)) { nav("/overview", { replace: true }); return null; }
  const c = (f: (p: any) => boolean) => rows.filter(f).length;
  const k: [string, any, string][] = [["إجمالي إجراءاتي", rows.length, "#00324f"], ["قيد التدقيق والتحسين", c((p) => ["reviewing", "analyzing"].includes(p.status) && p.pct < 100), "#f78e1e"],
    ["جاهزة للإرسال (100%)", c((p) => p.status === "reviewing" && p.pct >= 100), "#007dc5"], ["المعتمدة / المُعادة", `${c((p) => p.status === "approved")} / ${c((p) => p.status === "returned")}`, "#37b550"]];
  const ret = rows.filter((p) => p.status === "returned"), ready = rows.filter((p) => p.status === "reviewing" && p.pct >= 100);
  const alerts = [...ret.map((p) => `أعاد المختص «${p.title}» للتعديل. افتحه وراجع الملاحظات في الإشعارات.`), ...ready.map((p) => `«${p.title}» جاهز 100% وينتظر إرساله إلى إدارة التميز.`)];
  const CHK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>;
  return (<>
    <Greet name={user!.name} sub={`${user!.dept || ""} · ${ROLE_AR[user!.role]}`} />
    <div className="stats">{k.map((x, i) => <div key={i} className="stt" style={{ borderTopColor: x[2] }}><b>{x[1]}</b><span>{x[0]}</span></div>)}</div>
    {alerts.length > 0 && <div className="card" style={{ margin: "16px 0" }}><h3 style={{ marginTop: 0 }}>تنبيهات تحتاج انتباهك</h3><ul className="gv">{alerts.map((a, i) => <li key={i} className="w">{CHK}<span>{a}</span></li>)}</ul></div>}
    <div className="qbanner"><div><b>ابدأ جلسة مراجعة جديدة</b><p className="muted" style={{ margin: "2px 0 0" }}>آخر قالب نشط: {TPL} · v1.2</p></div><button className="btn" onClick={() => nav("/assistant")}>+ بدء جلسة مراجعة جديدة</button></div>
    <h3 className="h3" style={{ marginTop: 28 }}>أحدث الإجراءات</h3>
    {rows.length === 0 ? <Empty t="لا توجد إجراءات بعد" h="ارفع أول دليل ليبدأ المراجع الذكي فحصه.">{<button className="btn" onClick={() => nav("/assistant")}>رفع دليل</button>}</Empty> :
      <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table><tbody><tr><th>الإجراء</th><th>القالب</th><th>الجاهزية</th><th>الحالة</th><th></th></tr>{rows.slice(0, 5).map((p) => <Row key={p.id} p={p} full={false} />)}</tbody></table></div></div>}
  </>);
}

export function Mine() {
  const rows = useProcs();
  const [f, setF] = useState(""), [q, setQ] = useState("");
  const nav = useNavigate();
  if (!rows) return <Spinner />;
  const L = rows.filter((p) => (!f || pStatus(p)[0] === f) && (!q || p.title.includes(q)));
  const labels = [...new Set(rows.map((p) => pStatus(p)[0]))];
  return (<>
    <h2>إجراءاتي</h2>
    <div className="row fl">
      <label className="fsel"><span>الحالة</span><select id="mfs" value={f} onChange={(e) => setF(e.target.value)}><option value="">كل الحالات</option>{labels.map((l) => <option key={l}>{l}</option>)}</select></label>
      <input id="mq" placeholder="بحث بالاسم" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 160 }} />
      <button className="btn sm" onClick={() => nav("/assistant")}>+ دليل جديد</button>
    </div>
    <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table><tbody>
      <tr><th>الإجراء</th><th>القالب</th><th>الإصدار</th><th>الجاهزية</th><th>الحالة</th><th>آخر تحديث</th><th></th></tr>
      {L.map((p) => <Row key={p.id} p={p} full />)}
      {L.length === 0 && <tr><td colSpan={7} className="muted" style={{ padding: 20 }}>لا إجراءات مطابقة.</td></tr>}
    </tbody></table></div></div>
  </>);
}

export function Library() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const toast = useToast();
  useEffect(() => { api("/library").then(setRows); }, []);
  if (!rows) return <Spinner />;
  const R = rows.filter((r) => !q || (r.title + r.dept).includes(q));
  return (<>
    <h2>مكتبة الإجراءات</h2><p className="muted">الإجراءات المعتمدة رسميًا من مدير التميز المؤسسي.</p>
    <div className="row fl"><input id="lq" placeholder="بحث بالاسم أو الإدارة" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 200 }} /></div>
    <div className="card" style={{ padding: 0, overflow: "hidden" }}><div className="scroll"><table><tbody>
      <tr><th>الإجراء</th><th>الإدارة</th><th>الحالة</th><th>تاريخ الاعتماد</th><th></th></tr>
      {R.map((r) => <tr key={r.id}><td><b>{r.title}</b><div className="muted" style={{ fontSize: 13 }}>v{r.vn} · {r.owner}</div></td><td>{r.dept || "—"}</td><td><span className="badge ok">معتمد</span></td><td dir="ltr" style={{ textAlign: "start" }}>{fmtDate(r.updated_at)}</td>
        <td className="act"><div className="acts"><button className="btn sm ghost" onClick={() => download(`/versions/${r.version_id}/doc.docx`).catch((e) => toast(e.message, true))}>تنزيل الدليل <bdi dir="ltr">.docx</bdi></button></div></td></tr>)}
      {R.length === 0 && <tr><td colSpan={5} className="muted" style={{ padding: 20 }}>لا إجراءات معتمدة بعد.</td></tr>}
    </tbody></table></div></div>
  </>);
}

export function Activity() {
  const [ev, setEv] = useState<any[] | null>(null);
  useEffect(() => { api("/activity").then(setEv); }, []);
  if (!ev) return <Spinner />;
  const g: Record<string, any[]> = {};
  ev.forEach((e) => (g[e.title] ||= []).push(e));
  return (<>
    <h2>سجل الملاحظات والجاهزية</h2>
    {Object.keys(g).length === 0 ? <Empty t="لا يوجد نشاط بعد" h="يظهر هنا كل ما تفعله على أدلتك: الرفع، القرارات، الإرسال." /> :
      Object.entries(g).map(([t, es]) => <div className="lt" key={t}><b>{t}</b><ol>{es.map((e) => <li key={e.id}><i /><span>{e.text} <small className="muted" dir="ltr">{fmtDT(e.at)}</small></span></li>)}</ol></div>)}
  </>);
}

export function Profile() {
  const { user, login } = useAuth();
  const toast = useToast();
  const [nm, setNm] = useState(user!.name);
  const [st, setSt] = useState<any[]>([]);
  useEffect(() => { if (!isStaff(user)) api("/procedures").then((r) => setSt([[r.length, "إجراءاتي"], [r.filter((p: any) => p.status === "approved").length, "معتمدة"], [(r.length ? Math.round(r.reduce((a: number, p: any) => a + p.pct, 0) / r.length) : 0) + "%", "متوسط الجاهزية"]])); }, []);
  const save = async () => { try { const u = await api("/me", { method: "PATCH", body: { name: nm } }); login(localStorage.getItem("wq_token") || "", u); toast("حُفظت البيانات"); } catch (e: any) { toast(e.message, true); } };
  return (<>
    <div className="pfh"><div className="av">{user!.name.trim().slice(0, 1)}</div><div><h2 style={{ margin: 0 }}>{user!.name}</h2><div className="muted" dir="ltr" style={{ textAlign: "start" }}>{user!.email}</div><span className="pill">{ROLE_AR[user!.role]}</span></div></div>
    {st.length > 0 && <div className="stats">{st.map((x, i) => <div key={i} className="stt"><b>{x[0]}</b><span>{x[1]}</span></div>)}</div>}
    <div className="sc" style={{ marginTop: 20 }}><h3>البيانات الشخصية</h3><div className="fg" style={{ paddingBottom: 6 }}>
      <div className="field"><label htmlFor="sn">الاسم الكامل</label><input id="sn" value={nm} onChange={(e) => setNm(e.target.value)} /></div>
      <div className="field"><label>البريد الإلكتروني</label><input value={user!.email} dir="ltr" readOnly /></div>
      <div className="field"><label>الإدارة / الوحدة</label><input value={user!.dept || "—"} readOnly /></div></div>
      <button className="btn sm" onClick={save} style={{ marginBottom: 16 }}>حفظ</button></div>
  </>);
}

export function Settings() {
  const toast = useToast();
  const [tab, setTab] = useState("ac");
  const [pw, setPw] = useState({ old: "", nw: "" });
  const [fs, setFs] = useState(() => { try { return localStorage.getItem("wq_fs") || "m"; } catch { return "m"; } });
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const setSize = (v: string) => { setFs(v); document.documentElement.style.fontSize = { s: "15px", m: "16px", l: "18px" }[v]!; try { localStorage.setItem("wq_fs", v); } catch {} };
  const setTheme = (d: boolean) => { setDark(d); document.documentElement.dataset.theme = d ? "dark" : "light"; try { localStorage.setItem("wq_theme", d ? "dark" : "light"); } catch {} };
  const upd = async () => { try { await api("/auth/password", { body: { old: pw.old, new: pw.nw } }); toast("حُدّثت كلمة المرور"); setPw({ old: "", nw: "" }); } catch (e: any) { toast(e.message, true); } };
  const tabs: [string, string][] = [["ac", "الحساب والأمان"], ["ap", "المظهر وإمكانية الوصول"], ["hp", "الاختصارات والمساعدة"]];
  return (<>
    <h2>الإعدادات</h2>
    <div className="tabs">{tabs.map(([k, t]) => <button key={k} className={`tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === "ac" && <div className="sc"><h3>كلمة المرور</h3><p className="sd">استخدم 8 أحرف على الأقل مع أرقام ورموز.</p><div className="fg">
      <div className="field"><label htmlFor="pwo">الحالية</label><input id="pwo" type="password" dir="ltr" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} /></div>
      <div className="field"><label htmlFor="pwn">الجديدة</label><input id="pwn" type="password" dir="ltr" autoComplete="new-password" value={pw.nw} onChange={(e) => setPw({ ...pw, nw: e.target.value })} /></div></div>
      <button className="btn sm" onClick={upd} style={{ marginBottom: 16 }}>تحديث كلمة المرور</button></div>}
    {tab === "ap" && <div className="sc">
      <div className="sr"><div><b>المظهر</b><small>الوضع الداكن مريح للعين في الإضاءة المنخفضة</small></div><div className="seg"><button className={!dark ? "on" : ""} onClick={() => setTheme(false)}>فاتح</button><button className={dark ? "on" : ""} onClick={() => setTheme(true)}>داكن</button></div></div>
      <div className="sr"><div><b>حجم النص</b><small>يكبّر النص في كل الصفحات</small></div><div className="seg">{[["s", "صغير"], ["m", "عادي"], ["l", "كبير"]].map(([k, l]) => <button key={k} className={fs === k ? "on" : ""} onClick={() => setSize(k)}>{l}</button>)}</div></div></div>}
    {tab === "hp" && <div className="sc"><div className="sr"><div><b>البحث السريع</b><small>اضغط <kbd>Ctrl K</kbd> من أي صفحة للبحث في إجراءاتك</small></div></div><div className="sr"><div><b>تحتاج مساعدة؟</b><small>تواصل مع إدارة التميز المؤسسي عبر مختص التميز المسؤول عن إدارتك.</small></div></div></div>}
  </>);
}
