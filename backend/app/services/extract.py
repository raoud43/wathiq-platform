"""استخراج النص والصور من ملف الدليل (docx / pdf)."""
import io
import zipfile

from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

MAX_CHARS = 60_000
MAX_IMAGES = 3
MAX_IMAGE_BYTES = 4 * 1024 * 1024


def _iter_blocks(doc):
    """يعيد الفقرات والجداول بترتيبها في الوثيقة."""
    body = doc.element.body
    for child in body.iterchildren():
        tag = child.tag.rsplit("}", 1)[-1]
        if tag == "p":
            yield Paragraph(child, doc)
        elif tag == "tbl":
            yield Table(child, doc)


def docx_text(data: bytes) -> str:
    doc = Document(io.BytesIO(data))
    out: list[str] = []
    for blk in _iter_blocks(doc):
        if isinstance(blk, Paragraph):
            t = blk.text.strip()
            if t:
                style = (blk.style.name if blk.style is not None else "") or ""
                out.append(("## " if style.lower().startswith(("heading", "title")) else "") + t)
        else:
            out.append("[جدول]")
            for row in blk.rows:
                cells, prev = [], None
                for c in row.cells:
                    if c._tc is prev:  # خلية مدموجة
                        continue
                    prev = c._tc
                    cells.append(" ".join(c.text.split()))
                out.append("| " + " | ".join(cells) + " |")
            out.append("[نهاية الجدول]")
    text = "\n".join(out)
    return text[:MAX_CHARS]


def docx_images(data: bytes) -> list[tuple[bytes, str]]:
    """الصور المضمّنة (png/jpg) كي يراها النموذج متعدد الوسائط، مثل صورة المخطط."""
    res: list[tuple[bytes, str]] = []
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for name in z.namelist():
                low = name.lower()
                if not low.startswith("word/media/"):
                    continue
                mime = "image/png" if low.endswith(".png") else "image/jpeg" if low.endswith((".jpg", ".jpeg")) else None
                if not mime:
                    continue  # emf/wmf لا يقرؤها النموذج
                info = z.getinfo(name)
                if info.file_size > MAX_IMAGE_BYTES:
                    continue
                res.append((z.read(name), mime))
                if len(res) >= MAX_IMAGES:
                    break
    except zipfile.BadZipFile:
        pass
    return res


SECTION_KEYS = [
    ("intro", "المقدمة", ("المقدمة",)),
    ("goal", "الهدف", ("الهدف", "الغرض")),
    ("defs", "التعاريف", ("التعاريف", "التعريفات", "المصطلحات")),
    ("card", "بطاقة الإجراء", ("بطاقة الإجراء", "بطاقة الاجراء")),
    ("forms", "النماذج المستخدمة", ("النماذج",)),
    ("kpi", "مؤشرات الأداء", ("مؤشرات الأداء", "مؤشرات الاداء", "KPI")),
    ("raci", "مصفوفة الصلاحيات", ("مصفوفة", "RACI")),
    ("steps", "خطوات الإجراء", ("خطوات الإجراء", "خطوات الاجراء", "الخطوات")),
    ("diagram", "مخطط الإجراء", ("مخطط الإجراء", "مخطط الاجراء", "المخطط")),
    ("versions", "سجل الإصدار", ("سجل الإصدار", "سجل الاصدار", "الإصدارات")),
]


def detect_sections(text: str) -> list[dict]:
    """أقسام القالب الموجودة في الدليل (بحث بالكلمات المفتاحية في عناوين وفقرات قصيرة)."""
    lines = [ln.strip("# ").strip() for ln in text.splitlines() if ln.strip()]
    short = [ln for ln in lines if len(ln) <= 60]
    out = []
    for key, label, words in SECTION_KEYS:
        found = any(any(w in ln for w in words) for ln in short)
        out.append({"key": key, "label": label, "found": found})
    return out
