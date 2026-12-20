import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";
import { isStaff, useAuth } from "./auth";
import { Icn, Mark, ROLE_AR, chev, fmtDT } from "./lib";

const I = {
  dash: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>', studio: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11l2 2 4-4"/>',
  mine: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>', lib: '<path d="M5 4h4v16H5zM11 4h4v16h-4zM17 6l3 .8-3 13-3-.8z"/>',
  log: '<path d="M12 7v5l3 2M21 12a9 9 0 11-3-6.7"/>', set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>', iv: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v4M15 12v3"/>', ar: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>',
};

function Tools() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const load = () => api("/notifications").then(setRows).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQ(true); } if (e.key === "Escape") { setQ(false); setOpen(false); } };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, []);
  const un = rows.filter((r) => !r.read).length;
  return (
    <div className="tools">
      <button className="hbtn" onClick={() => setQ(true)} aria-label="بحث"><Icn d='<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>' /><span className="hl">بحث</span></button>
      <div className="bellw" ref={ref}>
        <button className="hbtn bl" aria-label="الإشعارات" onClick={() => { setOpen(!open); if (!open && un) api("/notifications/read", { method: "POST" }).then(load); }}>
          <Icn d='<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0"/>' />{un > 0 && <i className="cnt">{un}</i>}
        </button>
        {open && (
          <div className="npanel" role="dialog"><b>الإشعارات</b>
            {rows.length === 0 && <button disabled>لا توجد إشعارات</button>}
            {rows.map((n) => <button key={n.id} className={n.read ? "" : "u"} onClick={() => { setOpen(false); if (n.link) nav(n.link); }}>{n.text}<small style={{ display: "block", opacity: .6 }}>{fmtDT(n.at)}</small></button>)}
          </div>
        )}
      </div>
      {q && <QuickSearch onClose={() => setQ(false)} />}
    </div>
  );
}

function QuickSearch({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [items, setItems] = useState<{ t: string; s: string; to: string }[]>([]);
  useEffect(() => {
    (async () => {
      const out: any[] = [];
      if (user!.role === "ambassador") (await api("/procedures").catch(() => [])).forEach((p: any) => out.push({ t: p.title, s: "إجراءاتي", to: p.version_id ? `/assistant/${p.version_id}` : "/procedures" }));
      (await api("/library").catch(() => [])).forEach((p: any) => out.push({ t: p.title, s: "مكتبة الإجراءات", to: "/library" }));
      if (isStaff(user)) (await api("/archive").catch(() => [])).forEach((s: any) => out.push({ t: s.title, s: "الأرشيف · " + s.owner, to: `/inbox/${s.id}` }));
      setItems(out);
    })();
  }, []);
  const res = items.filter((i) => !text.trim() || i.t.includes(text.trim())).slice(0, 10);
  return createPortal(
    <div id="ovl" style={{ position: "fixed", inset: 0, zIndex: 50, background: "#00324f88", display: "grid", placeItems: "start center", paddingTop: "12vh" }} onClick={onClose}>
      <div className="qbox" role="dialog" aria-label="بحث" onClick={(e) => e.stopPropagation()}>
        <input id="qi" autoFocus placeholder="ابحث باسم الإجراء…" value={text} onChange={(e) => setText(e.target.value)} />
        <div id="qres">{res.length === 0 ? <p className="muted" style={{ padding: 14 }}>لا نتائج.</p> : res.map((r, i) => <button key={i} onClick={() => { onClose(); nav(r.to); }}><b>{r.t}</b><small className="muted"> {r.s}</small></button>)}</div>
      </div>
    </div>, document.body
  );
}

export function Shell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [col, setCol] = useState(() => { try { return localStorage.getItem("wq_col") === "1"; } catch { return false; } });
  const [pOpen, setP] = useState(false);
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const [todo, setTodo] = useState(0);
  const pr = useRef<HTMLDivElement>(null);
  useEffect(() => { document.body.classList.add("shellv"); return () => document.body.classList.remove("shellv"); }, []);
  useEffect(() => { setP(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { const f = (e: MouseEvent) => { if (pr.current && !pr.current.contains(e.target as Node)) setP(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, []);
  const staff = isStaff(user);
  useEffect(() => { if (staff) { const l = () => api("/inbox").then((r) => setTodo(r.length)).catch(() => {}); l(); const t = setInterval(l, 20000); return () => clearInterval(t); } }, [staff, loc.pathname]);
  const N: [string, string, string, string?][] = staff
    ? [["/overview", "لوحة المتابعة", I.dash], ["/inbox", "الوارد وطلبات الاعتماد", I.inbox, todo ? String(todo) : ""], ["/library", "مكتبة الإجراءات", I.lib],
       ...(user!.role === "manager" ? [["/team", "رموز الدعوة والسفراء", I.iv] as [string, string, string]] : []), ["/archive", "الأرشيف والتقارير", I.ar], ["/settings", "الإعدادات", I.set]]
    : [["/dashboard", "الرئيسية", I.dash], ["/assistant", "المساعد الذكي", I.studio], ["/procedures", "إجراءاتي", I.mine], ["/library", "مكتبة الإجراءات", I.lib], ["/activity", "سجل الملاحظات والجاهزية", I.log], ["/settings", "الإعدادات", I.set]];
  const isOn = (to: string) => loc.pathname === to || (to !== "/" && loc.pathname.startsWith(to + "/") && !(to === "/inbox" && false));
  const toggleCol = () => { setCol(!col); try { localStorage.setItem("wq_col", !col ? "1" : "0"); } catch {} };
  const toggleTheme = () => { const d = !dark; setDark(d); document.documentElement.dataset.theme = d ? "dark" : "light"; try { localStorage.setItem("wq_theme", d ? "dark" : "light"); } catch {} };
  const nm = user!.name, ini = nm.trim().slice(0, 1);
  return (
    <div className={`shell ${col ? "col" : ""}`}>
      <aside className="side" aria-label="القائمة">
        <div className="sbh">
          <button className="sbl" onClick={() => nav("/")} aria-label="وثّق"><Mark /><b>وثّق</b></button>
          <button className="sbt" onClick={toggleCol} aria-label="طيّ القائمة"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
        </div>
        {N.map(([to, t, ic, cnt]) => (
          <div key={to} className={`sg ${isOn(to) ? "act" : ""}`}>
            <button className={isOn(to) ? "on" : ""} title={t} onClick={() => nav(to)}><Icn d={ic} /><span>{t}</span>{cnt ? <i className="cnt2">{cnt}</i> : null}</button>
          </div>
        ))}
        <div className="sfoot">
          <div className="bellw sprof" ref={pr}>
            <button className="prof" onClick={() => setP(!pOpen)} aria-label="الحساب" aria-expanded={pOpen}><i>{ini}</i><span className="hl">{nm}</span>{chev}</button>
            {pOpen && (
              <div className="npanel pm" role="menu">
                <div className="pmh"><i>{ini}</i><div><b>مرحبًا، {nm.split(" ")[0]}</b><small dir="ltr">{user!.email}</small><span className="pill">{ROLE_AR[user!.role]}</span></div></div>
                <button onClick={() => nav("/profile")}>الملف الشخصي</button>
                <button onClick={() => nav("/settings")}>الإعدادات</button>
                {!staff && <button onClick={() => nav("/activity")}>سجل نشاطي</button>}
                <button className="out" onClick={() => { logout(); nav("/login"); }}>تسجيل الخروج</button>
              </div>
            )}
          </div>
          <div className="sut">
            <button className="hbtn" onClick={toggleTheme} aria-label="الوضع الداكن/الفاتح">
              {dark ? <Icn s={18} d='<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>' /> : <Icn s={18} d='<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10z"/>' />}
            </button>
          </div>
        </div>
      </aside>
      <div className="main2"><Tools /><div className="enter2"><Outlet /></div></div>
    </div>
  );
}
