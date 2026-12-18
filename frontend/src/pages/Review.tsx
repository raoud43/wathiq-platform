import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, download } from "../api";
import { Checklist, Diagram, RaciGrid, Recs, Ring } from "../components";
import { Badge, Icon, Modal, Spinner, useToast } from "../ui";

export default function Review() {
  const { vid } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [v, setV] = useState<any>(null);
  const [tab, setTab] = useState("recs");
  const [send, setSend] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<any>();
  const load = async () => { try { const r = await api(`/versions/${vid}`); setV(r); if (r.status === "analyzing") timer.current = setTimeout(load, 2000); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { load(); return () => clearTimeout(timer.current); }, [vid]);
  if (!v) return <Spinner />;
  if (v.status === "analyzing") return (
    <div className="card text-center py-14"><Spinner label="المراجع الذكي يقرأ الدليل ويبني المخطط…" /><div className="text-sm text-muted">«{v.file_name}» · قد يستغرق ذلك دقيقة</div></div>
  );
  if (v.status === "failed") return (
    <div className="card text-center py-12"><div className="font-bold text-lg text-bad mb-2">تعذّر تحليل الدليل</div><div className="text-sm mb-4">{v.error}</div>
      <div className="flex gap-2 justify-center"><button className="btn" onClick={async () => { await api(`/versions/${vid}/retry`, { method: "POST" }); setV({ ...v, status: "analyzing" }); load(); }}>إعادة المحاولة</button><Link to="/assistant" className="btn btn-ghost">رفع ملف آخر</Link></div></div>
  );
  const st = v.state, ck = v.check, ed = v.editable;
  const pending = st.recs.filter((r: any) => r.s === 0).length;
  const upd = (r: any) => setV(r);
  const onAct = async (i: number, a: string, reason?: string) => { try { upd(await api(`/versions/${vid}/recs/${i}/${a}`, { body: a === "skip" ? { reason } : undefined, method: "POST" })); } catch (e: any) { toast(e.message, true); throw e; } };
  const onSet = async (si: number, ri: number, val: string) => { try { upd(await api(`/versions/${vid}/raci`, { method: "PATCH", body: { si, ri, val } })); } catch (e: any) { toast(e.message, true); } };
  const dl = (p: string) => download(p).catch((e) => toast(e.message, true));
  const submit = async () => { setBusy(true); try { await api(`/versions/${vid}/submit`, { body: { attach_vsdx: false } }); toast("وصل الدليل إلى إدارة التميز"); nav("/procedures"); } catch (e: any) { toast(e.message, true); setBusy(false); } };
  const tabs: [string, string][] = [["recs", `التوصيات${pending ? ` (${pending})` : ""}`], ["raci", "مصفوفة RACI"], ["dg", "المخطط"], ["ck", "قائمة الفحص"]];
  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-4">
        <Ring pct={ck.pct} />
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 mb-1"><h1 className="text-xl font-bold m-0">{v.title}</h1><Badge s={v.proc_status === "reviewing" ? "reviewing" : v.proc_status} /></div>
          <div className="text-xs text-muted">{v.file_name} · {ck.ok} من {ck.total} بنودًا مستوفاة{ck.no > 0 && <span className="text-bad font-semibold"> · {ck.no} تمنع الإرسال</span>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${vid}/doc.docx`)}><Icon n="doc" />الملف المحدّث</button>
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${vid}/doc.docx?marked=1`)}><Icon n="doc" />مع تتبع التغييرات</button>
          <button className="btn btn-ghost" onClick={() => dl(`/versions/${vid}/report.pdf`)}><Icon n="pdf" />تقرير الجاهزية</button>
          {ed && <button className="btn btn-gold" disabled={!ck.can_submit} title={ck.can_submit ? "" : "عالج البنود التي تمنع الإرسال"} onClick={() => setSend(true)}><Icon n="send" />إرسال لإدارة التميز</button>}
        </div>
      </div>
      {!ed && <div className="card mb-4 !p-3 text-sm bg-soft">الدليل لدى إدارة التميز ولا يمكن تعديله الآن.</div>}
      {v.proc_status === "returned" && <div className="card mb-4 !p-3 text-sm border-bad text-bad font-semibold">أعاد المختص الدليل لك للتعديل. راجع الإشعارات لمعرفة السبب ثم أعد الإرسال.</div>}
      <div className="flex border-b border-line mb-4 overflow-x-auto">{tabs.map(([k, t]) => <button key={k} className={`tab ${tab === k ? "tab-on" : ""}`} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === "recs" && <Recs recs={st.recs} editable={ed} onAct={onAct} />}
      {tab === "raci" && <RaciGrid st={st} orig={v.orig} editable={ed} onSet={onSet} />}
      {tab === "dg" && <Diagram v={v} />}
      {tab === "ck" && <Checklist check={ck} />}
      {send && (
        <Modal title="إرسال إلى إدارة التميز" onClose={() => setSend(false)}>
          <p className="text-sm mt-0">سيصل الدليل مع تقرير الجاهزية ({ck.pct}%) وسجل كل ما فعلته إلى مختصي التميز، ويُجمَّد التعديل حتى يصلك القرار.</p>
          {pending > 0 && <p className="text-sm text-warn font-semibold">لديك {pending} توصية لم تبتّ فيها.</p>}
          <label className="flex items-start gap-2 text-sm opacity-60 my-3"><input type="checkbox" disabled className="mt-1" /><span>إرفاق ملف Visio (.vsdx) — يتوفر في المرحلة الثانية</span></label>
          <div className="flex gap-2 justify-end"><button className="btn btn-ghost" onClick={() => setSend(false)}>رجوع</button><button className="btn btn-gold" disabled={busy} onClick={submit}><Icon n="send" />تأكيد الإرسال</button></div>
        </Modal>
      )}
    </>
  );
}
