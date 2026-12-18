import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, download } from "../api";
import { useAuth } from "../auth";
import { Checklist, Diagram, RaciGrid, Recs, Ring } from "../components";
import { Badge, Empty, Icon, PageHead, ROLE_AR, Spinner, fmtDate, useToast } from "../ui";

export function Inbox() {
  const [rows, setRows] = useState<any[] | null>(null);
  const { user } = useAuth();
  useEffect(() => { const l = () => api("/inbox").then(setRows); l(); const t = setInterval(l, 15000); return () => clearInterval(t); }, []);
  if (!rows) return <Spinner />;
  return (
    <>
      <PageHead title="الوارد" sub={user!.role === "manager" ? "الأدلة الموصى باعتمادها والمرسلة إليك." : "الأدلة المرسلة من السفراء بانتظار مراجعتك."} />
      {rows.length === 0 ? <div className="card"><Empty title="لا توجد طلبات بانتظارك" hint="ستصلك إشعارات عند إرسال السفراء أدلتهم" /></div> : (
        <div className="tbl-wrap"><table className="tbl stack">
          <thead><tr><th className="w-[34%]">الإجراء</th><th className="w-[20%]">السفير</th><th className="w-[14%]">الجاهزية</th><th className="w-[16%]">الحالة</th><th className="w-[16%]"></th></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id}>
              <td data-l="الإجراء"><div className="font-bold">{s.title}</div><div className="text-xs text-muted">{fmtDate(s.submitted_at)}</div></td>
              <td data-l="السفير">{s.owner}<div className="text-xs text-muted">{s.dept}</div></td>
              <td data-l="الجاهزية"><div className="font-bold text-sm">{s.pct}%</div><div className="bar w-20"><i style={{ width: s.pct + "%" }} /></div></td>
              <td data-l="الحالة"><Badge s={s.status} /></td>
              <td data-l=""><Link to={`/inbox/${s.id}`} className="btn btn-sm">مراجعة</Link></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}

export function SubmissionPage() {
  const { sid } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState<any>(null);
  const [tab, setTab] = useState("recs");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api(`/submissions/${sid}`).then(setD).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, [sid]);
  if (!d) return <Spinner />;
  const v = d.version, st = v.state, ck = v.check;
  const dl = (p: string) => download(p).catch((e) => toast(e.message, true));
  const decide = async (action: string) => {
    setBusy(true);
    try { await api(`/submissions/${sid}/decide`, { body: { action, note } }); toast({ return: "أُعيد الدليل للسفير", recommend: "رُفعت التوصية للمدير", approve: "اعتُمد الدليل" }[action]!); if (user!.role === "ambassador") load(); else nav("/inbox"); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  };
  const tabs: [string, string][] = [["recs", "ملاحظات وقرارات السفير"], ["raci", "مصفوفة RACI"], ["dg", "المخطط"], ["ck", "قائمة الفحص"], ["log", "سجل العمليات"], ["notes", `القرارات (${d.notes.length})`]];
  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-4">
        <Ring pct={ck.pct} />
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 mb-1"><h1 className="text-xl font-bold m-0">{d.title}</h1><Badge s={d.status} /></div>
          <div className="text-xs text-muted">السفير {d.owner} · {d.dept || "—"} · أُرسل {fmtDate(d.submitted_at)}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${d.version_id}/doc.docx`)}><Icon n="doc" />الملف المحدّث</button>
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${d.version_id}/doc.docx?marked=1`)}><Icon n="doc" />مع التتبع</button>
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${d.version_id}/original.docx`)}><Icon n="doc" />الأصلي</button>
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${d.version_id}/report.pdf`)}><Icon n="pdf" />تقرير الجاهزية</button>
        </div>
      </div>
      <div className="flex border-b border-line mb-4 overflow-x-auto">{tabs.map(([k, t]) => <button key={k} className={`tab ${tab === k ? "tab-on" : ""}`} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === "recs" && <Recs recs={st.recs} editable={false} readOnly />}
      {tab === "raci" && <RaciGrid st={st} orig={v.orig} editable={false} />}
      {tab === "dg" && <Diagram v={v} />}
      {tab === "ck" && <Checklist check={ck} />}
      {tab === "log" && <div className="tbl-wrap">{d.events.map((e: any, i: number) => <div key={i} className="px-4 py-3 border-b border-line last:border-0 flex gap-3 text-sm"><span className="text-xs text-muted w-36 shrink-0">{fmtDate(e.at)}</span><span>{e.text}</span></div>)}</div>}
      {tab === "notes" && (d.notes.length ? <div className="flex flex-col gap-2">{d.notes.map((n: any) => <div key={n.id} className="card !p-4"><div className="text-xs text-muted mb-1">{n.by} · {ROLE_AR[n.role]} · {fmtDate(n.at)} · <b>{{ return: "إعادة", recommend: "توصية", approve: "اعتماد", comment: "تعليق" }[n.kind as string]}</b></div><div className="text-sm">{n.text || "—"}</div></div>)}</div> : <div className="card text-center text-muted">لا توجد قرارات بعد</div>)}
      {d.can_decide && (
        <div className="card mt-6">
          <div className="font-bold mb-2">قرارك</div>
          <textarea className="input !h-24 py-2" placeholder="ملاحظاتك للسفير (مطلوبة عند الإعادة)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2 mt-3">
            {user!.role === "specialist" && d.status === "pending" && <button className="btn" disabled={busy} onClick={() => decide("recommend")}><Icon n="check" />أوصي بالاعتماد</button>}
            {user!.role === "manager" && <button className="btn btn-gold" disabled={busy} onClick={() => decide("approve")}><Icon n="check" />اعتماد نهائي</button>}
            <button className="btn btn-danger" disabled={busy} onClick={() => decide("return")}>إعادة للسفير</button>
          </div>
        </div>
      )}
    </>
  );
}
