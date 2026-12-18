import { createContext, useCallback, useContext, useState, ReactNode } from "react";

export const ROLE_AR: Record<string, string> = { ambassador: "سفير التميز", specialist: "مختص التميز", manager: "مدير الإدارة" };
export const STATUS: Record<string, [string, string]> = {
  analyzing: ["قيد التحليل", "text-blue bg-surface"], reviewing: ["قيد مراجعتك", "text-warn bg-surface"],
  ready: ["جاهز للإرسال", "text-ok bg-surface"], submitted: ["لدى إدارة التميز", "text-blue bg-surface"],
  returned: ["أُعيد إليك", "text-bad bg-surface"], recommended: ["بانتظار اعتماد المدير", "text-ink bg-gold/25"],
  approved: ["معتمد", "text-ok bg-surface"], failed: ["تعذّر التحليل", "text-bad bg-surface"], pending: ["بانتظار المراجعة", "text-blue bg-surface"],
};
export const Badge = ({ s }: { s: string }) => { const [t, c] = STATUS[s] || [s, "bg-soft"]; return <span className={`badge ${c}`}>{t}</span>; };

export const fmtDate = (iso?: string | null) => iso ? new Date(iso).toLocaleString("ar-SA-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }) : "—";

export const Icon = ({ n, c = "w-4 h-4" }: { n: string; c?: string }) => {
  const p: Record<string, string> = {
    down: "M12 3v12m0 0l-4-4m4 4l4-4M5 21h14", doc: "M7 3h7l5 5v13H7zM14 3v5h5", pdf: "M6 3h8l4 4v14H6zM9 14h6M9 17h4", open: "M5 12h14m0 0l-5-5m5 5l-5 5",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", send: "M4 12l16-8-6 16-3-7z", check: "M5 13l4 4L19 7", x: "M6 6l12 12M18 6L6 18", undo: "M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3",
    bell: "M6 16V11a6 6 0 1112 0v5l2 2H4zM10 21h4", search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5", moon: "M20 14A8 8 0 1110 4a7 7 0 0010 10z", sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
    out: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9", plus: "M12 5v14M5 12h14", up: "M12 16V4m0 0L8 8m4-4l4 4M5 20h14", menu: "M4 7h16M4 12h16M4 17h16", home: "M4 11l8-7 8 7v9H4z", box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8", users: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-3.5-4-4.2",
    inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5", arch: "M3 5h18v4H3zM5 9v10h14V9M10 13h4", book: "M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10",
  };
  return <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p[n] || ""} /></svg>;
};

export const Spinner = ({ label }: { label?: string }) => (
  <div className="flex items-center gap-3 text-muted py-10 justify-center"><svg className="w-5 h-5 spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 3a9 9 0 019 9" strokeLinecap="round" /></svg>{label || "جارٍ التحميل…"}</div>
);

export const Empty = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <div className="text-center py-14 px-4"><div className="font-bold text-lg mb-1">{title}</div>{hint && <div className="text-muted text-sm mb-4">{hint}</div>}{action}</div>
);

export const PageHead = ({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
    <div><h1 className="text-2xl font-bold m-0">{title}</h1>{sub && <p className="text-muted text-sm mt-1 mb-0">{sub}</p>}</div>
    <div className="flex flex-wrap gap-2">{actions}</div>
  </div>
);

type Toast = { id: number; text: string; bad?: boolean };
const ToastCtx = createContext<(t: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: ReactNode }) {
  const [ts, set] = useState<Toast[]>([]);
  const push = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    set((x) => [...x, { id, text, bad }]);
    setTimeout(() => set((x) => x.filter((y) => y.id !== id)), bad ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-[90vw]" role="status">
        {ts.map((t) => <div key={t.id} className={`px-4 py-3 rounded-xl text-sm font-semibold shadow-lg text-white ${t.bad ? "bg-bad" : "bg-[#0b3b57]"}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div className="card w-full max-w-lg max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="flex items-center justify-between mb-3"><h2 className="m-0 text-lg font-bold">{title}</h2><button className="btn-ico" onClick={onClose} aria-label="إغلاق"><Icon n="x" /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <path d="M103.75 45.79A46 46 0 0 1 52.01 105.3" stroke="#007dc5" strokeWidth="8" fill="none" />
      <path d="M37 99.84A46 46 0 0 1 16.77 44.27" stroke="#00aeef" strokeWidth="8" fill="none" />
      <path d="M24.76 30.43A46 46 0 0 1 81.6 19.38" stroke="rgb(var(--navy))" strokeWidth="8" fill="none" />
      <path d="M37 61L54 77L92 34" stroke="rgb(var(--navy))" strokeWidth="10" fill="none" />
      <circle cx="101" cy="23" r="8" fill="#fcaf26" />
    </svg>
  );
}
