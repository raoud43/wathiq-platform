import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, download } from "../api";
import { Badge, Empty, Icon, PageHead, Spinner, fmtDate, useToast } from "../ui";

export default function Procedures() {
  const [rows, setRows] = useState<any[] | null>(null);
  const toast = useToast();
  const nav = useNavigate();
  const load = () => api("/procedures").then(setRows);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  if (!rows) return <Spinner />;
  const del = async (p: any) => { if (!confirm(`حذف «${p.title}»؟`)) return; try { await api(`/procedures/${p.id}`, { method: "DELETE" }); toast("حُذف الدليل"); load(); } catch (e: any) { toast(e.message, true); } };
  const dl = (path: string) => download(path).catch((e) => toast(e.message, true));
  return (
    <>
      <PageHead title="إجراءاتي" actions={<Link to="/assistant" className="btn"><Icon n="plus" />دليل جديد</Link>} />
      {rows.length === 0 ? <div className="card"><Empty title="لا توجد إجراءات بعد" hint="ارفع أول دليل ليبدأ المراجع الذكي فحصه" action={<Link to="/assistant" className="btn">رفع دليل</Link>} /></div> : (
        <div className="tbl-wrap">
          <table className="tbl stack">
            <thead><tr><th className="w-[38%]">الإجراء</th><th className="w-[18%]">الحالة</th><th className="w-[18%]">آخر تحديث</th><th className="w-[26%]">الإجراءات</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td data-l="الإجراء"><div className="font-bold">{p.title}</div><div className="text-xs text-muted">{p.file_name}</div>{p.error && <div className="text-xs text-bad mt-1">{p.error}</div>}</td>
                  <td data-l="الحالة"><Badge s={p.status} /></td>
                  <td data-l="آخر تحديث" className="text-muted text-xs">{fmtDate(p.updated_at)}</td>
                  <td data-l="الإجراءات">
                    <div className="flex gap-1.5 flex-wrap">
                      <button className="btn btn-sm" onClick={() => nav(`/assistant/${p.version_id}`)}>{p.status === "reviewing" || p.status === "returned" ? "متابعة" : "فتح"}</button>
                      {["submitted", "recommended", "approved", "reviewing", "returned"].includes(p.status) && <>
                        <button className="btn-ico" title="الملف المحدّث" onClick={() => dl(`/versions/${p.version_id}/doc.docx`)}><Icon n="doc" /></button>
                        <button className="btn-ico" title="تقرير الجاهزية" onClick={() => dl(`/versions/${p.version_id}/report.pdf`)}><Icon n="pdf" /></button></>}
                      {["failed", "reviewing", "returned", "analyzing"].includes(p.status) && <button className="btn-ico text-bad" title="حذف" onClick={() => del(p)}><Icon n="trash" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
