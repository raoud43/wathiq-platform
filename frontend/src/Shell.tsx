import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";
import { isStaff, useAuth } from "./auth";
import { Icon, Logo, Modal, ROLE_AR, fmtDate } from "./ui";

function Notifs() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const nav = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const load = () => api("/notifications").then(setRows).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);
  useEffect(() => { const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, []);
  const unread = rows.filter((r) => !r.read).length;
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ico relative" aria-label="الإشعارات" onClick={() => { setOpen(!open); if (!open && unread) api("/notifications/read", { method: "POST" }).then(load); }}>
        <Icon n="bell" />{unread > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-bad text-white text-[11px] grid place-items-center">{unread}</span>}
      </button>
      {open && (
        <div className="absolute left-0 mt-2 w-[min(360px,92vw)] card p-0 z-30 shadow-xl">
          <div className="px-4 py-3 border-b border-line font-bold text-sm">الإشعارات</div>
          <div className="max-h-[60vh] overflow-auto">
            {rows.length === 0 && <div className="p-6 text-center text-muted text-sm">لا توجد إشعارات</div>}
            {rows.map((n) => (
              <button key={n.id} className="w-full text-start px-4 py-3 border-b border-line last:border-0 hover:bg-soft" onClick={() => { setOpen(false); if (n.link) nav(n.link); }}>
                <div className={`text-sm ${n.read ? "" : "font-bold"}`}>{n.text}</div><div className="text-xs text-muted mt-1">{fmtDate(n.at)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Search({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<{ t: string; s: string; to: string }[]>([]);
  useEffect(() => {
    (async () => {
      const out: any[] = [];
      const mine = await api("/procedures").catch(() => []);
      mine.forEach((p: any) => out.push({ t: p.title, s: "دليلي", to: p.version_id ? `/assistant/${p.version_id}` : "/procedures" }));
      const lib = await api("/library").catch(() => []);
      lib.forEach((p: any) => out.push({ t: p.title, s: "المكتبة", to: "/library" }));
      if (isStaff(user)) (await api("/archive").catch(() => [])).forEach((s: any) => out.push({ t: s.title, s: "الأرشيف · " + s.owner, to: `/inbox/${s.id}` }));
      setItems(out);
    })();
  }, []);
  const res = items.filter((i) => !q.trim() || i.t.includes(q.trim())).slice(0, 12);
  return (
    <Modal title="بحث" onClose={onClose}>
      <input autoFocus className="input mb-3" placeholder="ابحث باسم الإجراء" value={q} onChange={(e) => setQ(e.target.value)} />
      {res.length === 0 && <div className="text-muted text-sm text-center py-6">لا توجد نتائج</div>}
      {res.map((r, i) => <button key={i} className="w-full flex justify-between gap-3 text-start px-3 py-2.5 rounded-lg hover:bg-soft" onClick={() => { onClose(); nav(r.to); }}><span className="font-semibold text-sm">{r.t}</span><span className="text-xs text-muted">{r.s}</span></button>)}
    </Modal>
  );
}

export function Shell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const [side, setSide] = useState(false);
  const [search, setSearch] = useState(false);
  useEffect(() => setSide(false), [loc.pathname]);
  const toggle = () => { const d = !dark; setDark(d); document.documentElement.dataset.theme = d ? "dark" : "light"; try { localStorage.setItem("wq_theme", d ? "dark" : "light"); } catch {} };
  const staff = isStaff(user);
  const links: [string, string, string][] = staff
    ? [["/inbox", "الوارد", "inbox"], ["/archive", "الأرشيف", "arch"], ["/library", "مكتبة الإجراءات", "book"], ...(user!.role === "manager" ? [["/team", "الفريق والدعوات", "users"] as [string, string, string]] : [])]
    : [["/assistant", "المساعد الذكي", "up"], ["/procedures", "إجراءاتي", "box"], ["/library", "مكتبة الإجراءات", "book"]];
  const Nav = (
    <>
      <div className="flex items-center gap-3 px-4 h-16 border-b border-line"><Logo /><div className="font-bold text-lg">وثّق</div></div>
      <nav className="p-3 flex flex-col gap-1 flex-1">
        {links.map(([to, t, ic]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-3 px-3 h-10 rounded-lg text-sm font-semibold ${isActive ? "bg-soft text-ink" : "text-muted hover:bg-soft"}`}><Icon n={ic} />{t}</NavLink>
        ))}
      </nav>
      <div className="p-3 border-t border-line">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-9 h-9 rounded-full bg-blue text-white grid place-items-center font-bold">{user!.name.slice(0, 1)}</div>
          <div className="min-w-0 flex-1"><div className="text-sm font-bold truncate">{user!.name}</div><div className="text-xs text-muted truncate">{ROLE_AR[user!.role]}</div></div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ico" onClick={toggle} aria-label="تبديل المظهر"><Icon n={dark ? "sun" : "moon"} /></button>
          <button className="btn btn-ghost btn-sm flex-1" onClick={() => { logout(); nav("/login"); }}><Icon n="out" />خروج</button>
        </div>
      </div>
    </>
  );
  return (
    <div className="min-h-full flex">
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-surface border-l border-line sticky top-0 h-screen">{Nav}</aside>
      {side && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setSide(false)}><aside className="w-64 h-full bg-surface flex flex-col" onClick={(e) => e.stopPropagation()}>{Nav}</aside></div>}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-16 px-4 md:px-8 flex items-center justify-between gap-2 sticky top-0 z-20 bg-page/90 backdrop-blur border-b border-line">
          <button className="btn-ico md:hidden" onClick={() => setSide(true)} aria-label="القائمة"><Icon n="menu" /></button>
          <div className="flex-1" />
          <div className="flex gap-2"><button className="btn-ico" onClick={() => setSearch(true)} aria-label="بحث"><Icon n="search" /></button><Notifs /></div>
        </div>
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-6"><Outlet /></main>
      </div>
      {search && <Search onClose={() => setSearch(false)} />}
    </div>
  );
}
