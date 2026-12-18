import { useEffect, useState } from "react";
import { api } from "../api";
import { Icon, PageHead, ROLE_AR, Spinner, fmtDate, useToast } from "../ui";

export default function Team() {
  const [inv, setInv] = useState<any[] | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [f, setF] = useState({ role: "ambassador", dept: "", max_uses: 1 });
  const toast = useToast();
  const load = () => { api("/invites").then(setInv); api("/users").then(setUsers); };
  useEffect(load, []);
  if (!inv) return <Spinner />;
  const make = async () => { try { const r = await api("/invites", { body: f }); try { await navigator.clipboard.writeText(r.code); } catch {} toast(`أُنشئ الرمز ${r.code} ونُسخ`); load(); } catch (e: any) { toast(e.message, true); } };
  return (
    <>
      <PageHead title="الفريق والدعوات" sub="رمز الدعوة يحدد دور من يسجّل به." />
      <div className="card mb-6">
        <div className="font-bold mb-3">دعوة جديدة</div>
        <div className="grid gap-3 sm:grid-cols-4 items-end">
          <label className="text-xs text-muted">الدور<select className="input mt-1" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="ambassador">سفير التميز</option><option value="specialist">مختص التميز</option><option value="manager">مدير الإدارة</option></select></label>
          <label className="text-xs text-muted">الإدارة<input className="input mt-1" value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })} placeholder="مثال: الموارد البشرية" /></label>
          <label className="text-xs text-muted">عدد الاستخدامات<input type="number" min={1} max={100} className="input mt-1" value={f.max_uses} onChange={(e) => setF({ ...f, max_uses: +e.target.value || 1 })} /></label>
          <button className="btn h-10" onClick={make}><Icon n="plus" />إنشاء رمز</button>
        </div>
      </div>
      <h2 className="text-lg font-bold mb-2">الرموز</h2>
      <div className="tbl-wrap mb-6"><table className="tbl stack">
        <thead><tr><th className="w-[30%]">الرمز</th><th className="w-[20%]">الدور</th><th className="w-[20%]">الإدارة</th><th className="w-[12%]">الاستخدام</th><th className="w-[18%]"></th></tr></thead>
        <tbody>{inv.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-8">لا توجد رموز</td></tr>}{inv.map((i) => (
          <tr key={i.id}><td data-l="الرمز" dir="ltr" className="font-mono font-bold text-start">{i.code}</td><td data-l="الدور">{ROLE_AR[i.role]}</td><td data-l="الإدارة">{i.dept || "—"}</td><td data-l="الاستخدام">{i.uses}/{i.max_uses}</td>
            <td data-l="">{i.active ? <div className="flex gap-1.5"><button className="btn btn-sm btn-ghost" onClick={() => { navigator.clipboard?.writeText(i.code); toast("نُسخ الرمز"); }}>نسخ</button><button className="btn btn-sm btn-danger" onClick={() => api(`/invites/${i.id}/disable`, { method: "POST" }).then(load)}>إيقاف</button></div> : <span className="text-xs text-muted">غير فعّال</span>}</td></tr>))}</tbody>
      </table></div>
      <h2 className="text-lg font-bold mb-2">المستخدمون</h2>
      <div className="tbl-wrap"><table className="tbl stack">
        <thead><tr><th className="w-[30%]">الاسم</th><th className="w-[30%]">البريد</th><th className="w-[20%]">الدور</th><th className="w-[20%]">الإدارة</th></tr></thead>
        <tbody>{users.map((u) => <tr key={u.id}><td data-l="الاسم" className="font-bold">{u.name}</td><td data-l="البريد" dir="ltr" className="text-start">{u.email}</td><td data-l="الدور">{ROLE_AR[u.role]}</td><td data-l="الإدارة">{u.dept || "—"}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}
