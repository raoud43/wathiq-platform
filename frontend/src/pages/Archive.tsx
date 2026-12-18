import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, download } from "../api";
import { Badge, Empty, Icon, PageHead, Spinner, fmtDate, useToast } from "../ui";

export default function Archive() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [f, setF] = useState("");
  const toast = useToast();
  useEffect(() => { api("/archive").then(setRows); }, []);
  if (!rows) return <Spinner />;
  const list = rows.filter((r) => !f || r.status === f);
  return (
    <>
      <PageHead title="الأرشيف" sub="كل ما أُرسل لإدارة التميز وقراراتها." actions={<button className="btn btn-ghost" onClick={() => download("/archive.csv").catch((e) => toast(e.message, true))}><Icon n="down" />تصدير CSV</button>} />
      <div className="flex gap-2 mb-4"><select className="input !w-56" value={f} onChange={(e) => setF(e.target.value)} aria-label="الحالة"><option value="">كل الحالات</option><option value="pending">بانتظار المراجعة</option><option value="recommended">موصى به</option><option value="returned">مُعاد</option><option value="approved">معتمد</option></select></div>
      {list.length === 0 ? <div className="card"><Empty title="لا توجد سجلات" /></div> : (
        <div className="tbl-wrap"><table className="tbl stack">
          <thead><tr><th className="w-[32%]">الإجراء</th><th className="w-[18%]">السفير</th><th className="w-[16%]">الحالة</th><th className="w-[10%]">الجاهزية</th><th className="w-[16%]">الإرسال</th><th className="w-[8%]"></th></tr></thead>
          <tbody>{list.map((s) => (
            <tr key={s.id}>
              <td data-l="الإجراء" className="font-bold">{s.title}</td><td data-l="السفير">{s.owner}</td><td data-l="الحالة"><Badge s={s.status} /></td>
              <td data-l="الجاهزية" className="font-bold">{s.pct}%</td><td data-l="الإرسال" className="text-xs text-muted">{fmtDate(s.submitted_at)}</td>
              <td data-l=""><Link className="btn btn-sm btn-ghost" to={`/inbox/${s.id}`}>فتح</Link></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}
