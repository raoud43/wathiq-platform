import { useEffect, useState } from "react";
import { api, download } from "../api";
import { Badge, Empty, Icon, PageHead, Spinner, fmtDate, useToast } from "../ui";

export default function Library() {
  const [rows, setRows] = useState<any[] | null>(null);
  const toast = useToast();
  useEffect(() => { api("/library").then(setRows); }, []);
  if (!rows) return <Spinner />;
  return (
    <>
      <PageHead title="مكتبة الإجراءات" sub="الإجراءات المعتمدة من مدير الإدارة." />
      {rows.length === 0 ? <div className="card"><Empty title="لا توجد إجراءات معتمدة بعد" hint="تظهر هنا الأدلة بعد اعتماد المدير لها" /></div> : (
        <div className="tbl-wrap"><table className="tbl stack">
          <thead><tr><th className="w-[40%]">الإجراء</th><th className="w-[20%]">السفير</th><th className="w-[20%]">تاريخ الاعتماد</th><th className="w-[20%]">الملف</th></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}>
              <td data-l="الإجراء"><div className="font-bold">{p.title}</div><Badge s="approved" /></td>
              <td data-l="السفير">{p.owner}<div className="text-xs text-muted">{p.dept}</div></td>
              <td data-l="الاعتماد" className="text-xs text-muted">{fmtDate(p.updated_at)}</td>
              <td data-l="الملف"><button className="btn btn-sm" onClick={() => download(`/versions/${p.version_id}/doc.docx`).catch((e) => toast(e.message, true))}><Icon n="down" />تنزيل Word</button></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}
