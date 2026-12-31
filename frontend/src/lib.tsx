import { createContext, useCallback, useContext, useState, ReactNode } from "react";

export const ROLE_AR: Record<string, string> = { ambassador: "سفير التميز", specialist: "مختص التميز", manager: "مدير التميز" };
export const esc = (s: any) => String(s ?? "");

export const fmtDate = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }) : "—";
export const fmtDT = (iso?: string | null) => iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "Asia/Riyadh", hour12: false, dateStyle: "short", timeStyle: "short" } as any) : "—";

export const Icn = ({ d, s = 18 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
export const Mark = ({ s = 34 }: { s?: number }) => <svg width={s} height={s} aria-hidden="true"><use href="#mark" /></svg>;
export const chev = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;

export function Ring({ p, sz = 132, lab }: { p: number; sz?: number; lab?: string }) {
  const r = 52, C = 2 * Math.PI * r, L = C / 4 - (C * 8) / 360, col = ["#bfdef1", "#80bde3", "#4199d3", "#007dc5"];
  const t = lab ?? Math.round(p * 100) + "%";
  return (
    <svg className="rg" width={sz} height={sz} viewBox="0 0 130 130" role="img" aria-label={t}>
      {[0, 1, 2, 3].map((k) => {
        const f = Math.max(0, Math.min(1, p * 4 - k)), rot = `rotate(${-90 + k * 90 + 4} 65 65)`;
        return (<g key={k}><circle cx="65" cy="65" r={r} fill="none" stroke="#dbe7f0" strokeWidth="14" strokeDasharray={`${L} ${C}`} transform={rot} />
          {f > 0 && <circle cx="65" cy="65" r={r} fill="none" stroke={col[k]} strokeWidth="14" strokeDasharray={`${(f * L).toFixed(1)} ${C}`} transform={rot} />}</g>);
      })}
      <text x="65" y="73" textAnchor="middle" fontSize="26" fontWeight="700" fill="#00324f" fontFamily="Plex">{t}</text>
    </svg>
  );
}

export const Bar = ({ n, v, c }: { n: string; v: number; c?: string }) => (
  <div className="br"><span>{n}</span><div className="bar"><i style={{ width: `${v}%`, ...(c ? { background: c } : {}) }} /></div><b>{v}%</b></div>
);

export function Journey({ list, cur }: { list: string[]; cur: number }) {
  return (<>
    <div className="stages" role="list">{list.map((t, i) => <div key={i} role="listitem" className={i < cur ? "done" : i === cur ? "now" : ""}>{t}</div>)}</div>
    <div className="hint" aria-live="polite">{cur >= list.length ? "اكتملت رحلتك ✓" : <>الآن: <b>{list[cur]}</b>{list[cur + 1] ? ` · التالي: ${list[cur + 1]}` : ""}</>}</div>
  </>);
}

/* حالات الإجراء عند السفير (كما في النموذج الأولي) */
export function pStatus(p: any): [string, string] {
  if (p.status === "approved") return ["معتمد", "ok"];
  if (p.status === "returned") return ["مُعاد للتعديل", "bad"];
  if (p.status === "submitted" || p.status === "recommended") return ["مرسل للاعتماد", ""];
  if (p.status === "failed") return ["تعذّر التحليل", "bad"];
  if (p.status === "analyzing") return ["قيد التحليل", ""];
  if (p.pct >= 100) return ["جاهز 100%", "tc"];
  return ["قيد التدقيق", ""];
}
export const SUB_AR: Record<string, [string, string]> = {
  pending: ["قيد المراجعة", ""], recommended: ["معتمد فنيًا", "tc"], returned: ["أُعيد لسفير التميز", "bad"], approved: ["معتمد", "ok"],
};
export const Stg4 = ({ s }: { s: string }) => {
  const c = s === "pending" ? 1 : s === "recommended" ? 2 : s === "approved" ? 4 : 1;
  return <span className={`mini ${s === "returned" ? "rt" : ""}`}>{[0, 1, 2, 3].map((k) => <i key={k} className={k < c ? "d" : k === c ? "n" : ""} />)}</span>;
};

type T = { id: number; text: string; bad?: boolean };
const ToastCtx = createContext<(t: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: ReactNode }) {
  const [t, set] = useState<T | null>(null);
  const push = useCallback((text: string, bad?: boolean) => { const id = Date.now(); set({ id, text, bad }); setTimeout(() => set((x) => (x && x.id === id ? null : x)), bad ? 6000 : 3200); }, []);
  return <ToastCtx.Provider value={push}>{children}{t && <div id="toast" role="status" style={t.bad ? { background: "#b42323" } : undefined}>{t.text}</div>}</ToastCtx.Provider>;
}

export const Spinner = ({ label }: { label?: string }) => <div className="ldr" role="status"><div className="orb"><i /><i /><i /></div><span>{label || "جارٍ التحميل…"}</span></div>;
export const Empty = ({ t, h, children }: { t: string; h?: string; children?: ReactNode }) => (
  <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}><h3>{t}</h3>{h && <p className="muted" style={{ marginBottom: 14 }}>{h}</p>}{children}</div>
);
export const Greet = ({ name, sub }: { name: string; sub: string }) => (<div style={{ marginBottom: 18 }}><h2 style={{ marginBottom: 2 }}>مرحبًا، {name.split(" ")[0]} <span className="wv">👋</span></h2><p className="muted">{sub}</p></div>);
