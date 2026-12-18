import { DragEvent, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Icon, PageHead, useToast } from "../ui";

export default function Assistant() {
  const nav = useNavigate();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const send = async (f?: File | null) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".docx")) return toast("الصيغة المدعومة حاليًا ملف Word بامتداد docx", true);
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await api("/procedures", { form: fd });
      nav(`/assistant/${r.version_id}`);
    } catch (e: any) { toast(e.message, true); setBusy(false); }
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files?.[0]); };
  return (
    <>
      <PageHead title="المساعد الذكي" sub="ارفع دليل الإجراء ليفحصه المراجع الذكي ويقترح التعديلات، ثم أرسله لإدارة التميز عند جاهزيته." />
      <div className="grid gap-3 sm:grid-cols-4 mb-6">
        {[["1", "ارفع دليلك", "ملف Word بقالب الإدارة"], ["2", "يفحصه المراجع", "ويبني المخطط ومصفوفة RACI"], ["3", "صحّح بذكاء", "اقبل الاقتراحات أو تخطَّها بسبب"], ["4", "أرسل بثقة", "ينزل الملف المحدّث وتقرير الجاهزية"]].map(([n, t, d]) => (
          <div key={n} className="card !p-4"><div className="w-7 h-7 rounded-full bg-navy text-surface grid place-items-center text-sm font-bold mb-2">{n}</div><div className="font-bold text-sm">{t}</div><div className="text-xs text-muted mt-1">{d}</div></div>
        ))}
      </div>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        className={`rounded-[14px] border-2 border-dashed p-10 text-center bg-surface transition ${over ? "border-blue bg-soft" : "border-line"}`}>
        <div className="w-14 h-14 rounded-full bg-soft grid place-items-center mx-auto mb-3 text-blue"><Icon n="up" c="w-7 h-7" /></div>
        <div className="font-bold text-lg mb-1">{busy ? "جارٍ رفع الملف…" : "اسحب دليل الإجراء هنا"}</div>
        <div className="text-muted text-sm mb-4">ملف Word (docx) حتى 15 ميجابايت</div>
        <button className="btn" disabled={busy} onClick={() => ref.current?.click()}>اختيار ملف</button>
        <input ref={ref} type="file" hidden accept=".docx" onChange={(e) => send(e.target.files?.[0])} />
      </div>
    </>
  );
}
