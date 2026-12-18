import { useState } from "react";
import { Icon } from "./ui";

export const Ring = ({ pct, size = 84 }: { pct: number; size?: number }) => {
  const r = size / 2 - 7, c = 2 * Math.PI * r;
  const col = pct >= 80 ? "rgb(var(--ok))" : pct >= 50 ? "rgb(var(--warn))" : "rgb(var(--bad))";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`الجاهزية ${pct}%`}>
      <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="7" /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} /></svg>
      <div className="absolute inset-0 grid place-items-center font-bold text-lg">{pct}%</div>
    </div>
  );
};

const KIND_AR: Record<string, string> = { raci: "حوكمة RACI", dur: "المدة", name: "اسم الخطوة", def: "تعريف", note: "ملاحظة عامة" };

export function Recs({ recs, editable, onAct, readOnly }: { recs: any[]; editable: boolean; onAct?: (i: number, a: string, reason?: string) => Promise<void>; readOnly?: boolean }) {
  const [skip, setSkip] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (i: number, a: string, r?: string) => { setBusy(true); try { await onAct!(i, a, r); setSkip(null); setReason(""); } finally { setBusy(false); } };
  if (!recs.length) return <div className="card text-center text-muted">لم يجد المراجع الذكي ملاحظات.</div>;
  return (
    <div className="flex flex-col gap-3">
      {recs.map((r, i) => (
        <div key={i} className={`card !p-4 border-s-4 ${r.s === 1 ? "border-s-ok" : r.s === 2 ? "border-s-line" : "border-s-gold"}`}>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="badge text-blue bg-surface">{KIND_AR[r.kind]}</span><span className="text-xs text-muted">{r.ll}</span>
            {r.s === 1 && <span className="badge text-ok bg-surface ms-auto">قُبلت</span>}{r.s === 2 && <span className="badge text-muted bg-surface ms-auto">تُخطيت</span>}
          </div>
          <div className="font-bold text-[15px] mb-1">{r.t}</div>
          <div className="text-sm"><span className="text-muted">الاقتراح: </span><span className="font-semibold">{r.v}</span></div>
          <div className="text-xs text-muted mt-1">{r.why}</div>
          {r.s === 2 && <div className="text-xs mt-2 p-2 rounded-lg bg-soft"><b>سبب التخطي:</b> {r.sr}</div>}
          {!readOnly && editable && (
            <div className="mt-3">
              {skip === i ? (
                <div className="flex flex-wrap gap-2">
                  <input autoFocus className="input flex-1 min-w-[200px]" placeholder="اكتب سبب التخطي (مطلوب)" value={reason} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => e.key === "Enter" && reason.trim().length > 2 && act(i, "skip", reason)} />
                  <button className="btn btn-sm h-10" disabled={busy || reason.trim().length < 3} onClick={() => act(i, "skip", reason)}>تأكيد التخطي</button>
                  <button className="btn btn-sm btn-ghost h-10" onClick={() => setSkip(null)}>إلغاء</button>
                </div>
              ) : r.s === 0 ? (
                <div className="flex gap-2"><button className="btn btn-sm" disabled={busy} onClick={() => act(i, "accept")}><Icon n="check" />قبول</button><button className="btn btn-sm btn-ghost" onClick={() => { setSkip(i); setReason(""); }}>تخطي</button></div>
              ) : (
                <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => act(i, "undo")}><Icon n="undo" />تراجع</button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const NEXT: Record<string, string> = { "": "R", R: "A", A: "C", C: "I", I: "" };
const COL: Record<string, string> = { R: "bg-blue text-white", A: "bg-gold text-[#00324f]", C: "bg-soft text-ink", I: "bg-line/50 text-muted", "": "text-muted/40" };

export function RaciGrid({ st, orig, editable, onSet }: { st: any; orig: any; editable: boolean; onSet?: (si: number, ri: number, v: string) => void }) {
  const first = 28, each = (100 - first) / st.roles.length;
  return (
    <div className="tbl-wrap">
      <table className="tbl !table-fixed">
        <thead><tr><th style={{ width: first + "%" }}>الخطوة</th>{st.roles.map((r: string, i: number) => <th key={i} className="text-center" style={{ width: each + "%" }}>{r}</th>)}</tr></thead>
        <tbody>
          {st.steps.map((s: any, si: number) => {
            const nA = s.r.filter((x: string) => x === "A").length;
            return (
              <tr key={si} className={nA !== 1 ? "bg-bad/5" : ""}>
                <td><div className="font-bold">{si + 1}. {s.n}</div>{nA !== 1 && <div className="text-xs text-bad mt-0.5">{nA === 0 ? "بلا مساءَل (A)" : "أكثر من مساءَل (A)"}</div>}</td>
                {s.r.map((x: string, ri: number) => {
                  const changed = orig?.steps?.[si] && orig.steps[si].r[ri] !== x;
                  return (
                    <td key={ri} className="text-center">
                      <button disabled={!editable} onClick={() => onSet?.(si, ri, NEXT[x])} aria-label={`${s.n} - ${st.roles[ri]}: ${x || "فارغ"}`}
                        className={`w-10 h-9 rounded-lg font-bold text-sm border ${changed ? "border-ok" : "border-transparent"} ${COL[x]} ${editable ? "hover:ring-2 ring-blue/40" : ""}`}>{x || "·"}</button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="px-4 py-2.5 text-xs text-muted border-t border-line">R منفّذ · A مساءَل (واحد لكل خطوة) · C مستشار · I مُخطَر{editable && " · اضغط الخلية لتغيير الرمز"}. الخلايا المعدّلة بإطار أخضر.</div>
    </div>
  );
}

export function Checklist({ check }: { check: any }) {
  const groups: Record<string, any[]> = {};
  check.items.forEach((i: any) => (groups[i.g] ||= []).push(i));
  const S: Record<string, [string, string]> = { ok: ["مستوفى", "text-ok"], no: ["يمنع الإرسال", "text-bad"], warn: ["تنبيه", "text-warn"], man: ["يدوي", "text-muted"] };
  return (
    <div className="flex flex-col gap-4">
      {Object.entries(groups).map(([g, items]) => (
        <div key={g} className="tbl-wrap">
          <div className="px-4 py-2.5 font-bold text-sm border-b border-line bg-soft/50">{g}</div>
          {items.map((i, k) => (
            <div key={k} className="px-4 py-3 border-b border-line last:border-0 flex gap-3 items-start">
              <span className={`badge ${S[i.s][1]} bg-surface shrink-0 min-w-[84px] justify-center`}>{S[i.s][0]}</span>
              <div className="min-w-0"><div className="text-sm font-semibold">{i.t}</div>{i.d && <div className="text-xs text-muted mt-0.5">{i.d}</div>}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Diagram({ v }: { v: any }) {
  const [w, setW] = useState<"cur" | "orig">("cur");
  return (
    <div>
      <div className="flex gap-2 mb-3"><button className={`btn btn-sm ${w === "cur" ? "" : "btn-ghost"}`} onClick={() => setW("cur")}>بعد التعديل</button><button className={`btn btn-sm ${w === "orig" ? "" : "btn-ghost"}`} onClick={() => setW("orig")}>الأصل</button></div>
      <div className="dg" dangerouslySetInnerHTML={{ __html: w === "cur" ? v.svg : v.svg_orig }} />
    </div>
  );
}
