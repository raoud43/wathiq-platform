"""دليل إجرائي تجريبي بسيط بنفس هيكل القالب، يُستخدم في الاختبارات."""
import io

from docx import Document

ROLES = ["مقدم الطلب", "الموارد البشرية", "المدير المباشر", "مدير الإدارة"]
STEPS = [
    ("تقديم طلب الإجازة", "يوم", ["R", "I", "C", "A"]),
    ("مراجعة الرصيد", "", ["I", "R", "", "A"]),
    ("متابعة الطلب", "يومان", ["I", "R", "A", "A"]),
    ("اعتماد الطلب", "يوم", ["I", "C", "R", "A"]),
    ("إشعار الموظف", "ساعات", ["I", "R", "", "A"]),
]


def make_docx() -> bytes:
    d = Document()
    for h, body in [("المقدمة", "يصف هذا الدليل إجراء طلب الإجازة."), ("الهدف", "تنظيم طلبات الإجازة."),
                    ("التعاريف والمصطلحات", "الإجازة: انقطاع مصرّح به."), ("بطاقة الإجراء", "مالك الإجراء: الموارد البشرية."),
                    ("النماذج المستخدمة", "نموذج طلب إجازة."), ("مؤشرات الأداء (KPIs)", "—")]:
        d.add_heading(h, 1)
        d.add_paragraph(body)
    d.add_heading("مصفوفة الصلاحيات", 1)
    t = d.add_table(rows=1 + len(STEPS), cols=1 + len(ROLES))
    t.rows[0].cells[0].text = "الخطوة"
    for i, r in enumerate(ROLES):
        t.rows[0].cells[i + 1].text = r
    for i, (n, _, raci) in enumerate(STEPS):
        t.rows[i + 1].cells[0].text = n
        for j, x in enumerate(raci):
            t.rows[i + 1].cells[j + 1].text = x
    d.add_heading("خطوات الإجراء", 1)
    t2 = d.add_table(rows=1 + len(STEPS), cols=3)
    for c, h in zip(t2.rows[0].cells, ["الخطوة", "الجهة", "المدة الزمنية"]):
        c.text = h
    for i, (n, dur, raci) in enumerate(STEPS):
        t2.rows[i + 1].cells[0].text = n
        t2.rows[i + 1].cells[1].text = ROLES[raci.index("R")]
        t2.rows[i + 1].cells[2].text = dur
    d.add_heading("مخطط الإجراء", 1)
    d.add_paragraph("")
    b = io.BytesIO()
    d.save(b)
    return b.getvalue()
