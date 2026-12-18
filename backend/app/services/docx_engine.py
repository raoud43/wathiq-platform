"""تعديل ملف Word الأصلي: نسخة بتتبع التغييرات للمختص، ونسخة نظيفة للإدارة، مع إدراج المخطط."""
import copy
import io
import re
from datetime import datetime, timezone

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm

AUTHOR = "وثّق (المراجع الذكي)"
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").replace("\u200f", "").replace("\u200e", "")).strip()


def ptext(p) -> str:
    return "".join(t.text or "" for t in p.iter(qn("w:t")) if not _in_del(t))


def _in_del(el) -> bool:
    while el is not None:
        if el.tag == qn("w:del"):
            return True
        el = el.getparent()
    return False


class Ctx:
    def __init__(self, marked: bool):
        self.marked, self.n = marked, 9000
        self.date = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    def mark(self, tag: str):
        el = OxmlElement(tag)
        self.n += 1
        el.set(qn("w:id"), str(self.n))
        el.set(qn("w:author"), AUTHOR)
        el.set(qn("w:date"), self.date)
        return el


def _mk_run(text: str, rpr=None, rtl=True, deleted=False):
    r = OxmlElement("w:r")
    if rpr is not None:
        r.append(copy.deepcopy(rpr))
    else:
        r.append(OxmlElement("w:rPr"))
    pr = r.find(qn("w:rPr"))
    if rtl and pr.find(qn("w:rtl")) is None:
        pr.append(OxmlElement("w:rtl"))
    t = OxmlElement("w:delText" if deleted else "w:t")
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    t.text = text
    r.append(t)
    return r


def _runs(p):
    return [r for r in p.iter(qn("w:r")) if not _in_del(r) and r.find(qn("w:t")) is not None]


def replace_text(p, old: str, new: str, ctx: Ctx) -> bool:
    """يستبدل أول ظهور لـ old داخل الفقرة، حتى لو توزّع على عدة runs."""
    runs = _runs(p)
    texts = ["".join(t.text or "" for t in r.findall(qn("w:t"))) for r in runs]
    full = "".join(texts)
    i = full.find(old)
    if i < 0 or not old:
        return False
    j = i + len(old)
    pos = 0
    first_rpr = None
    last_del = None
    placed = False
    for r, txt in zip(runs, texts):
        a, b = pos, pos + len(txt)
        pos = b
        if b <= i or a >= j:
            continue
        s_, e_ = max(i, a) - a, min(j, b) - a
        rpr = r.find(qn("w:rPr"))
        if first_rpr is None:
            first_rpr = rpr
        nodes = []
        if txt[:s_]:
            nodes.append(_mk_run(txt[:s_], rpr, rtl=False))
        if ctx.marked:
            d = ctx.mark("w:del")
            d.append(_mk_run(txt[s_:e_], rpr, rtl=False, deleted=True))
            nodes.append(d)
            last_del = d
        elif not placed:
            nodes.append(_mk_run(new, first_rpr, rtl=False))
            placed = True
        if txt[e_:]:
            nodes.append(_mk_run(txt[e_:], rpr, rtl=False))
        par = r.getparent()
        k = par.index(r)
        par.remove(r)
        for n in nodes:
            par.insert(k, n)
            k += 1
    if ctx.marked and last_del is not None:
        ins = ctx.mark("w:ins")
        ins.append(_mk_run(new, first_rpr, rtl=False))
        last_del.addnext(ins)
    return True


def set_cell(cell_el, new: str, ctx: Ctx):
    """يضبط نص خلية (tc): يستبدل النص الحالي كاملًا أو يضيف إن كانت فارغة."""
    ps = cell_el.findall(qn("w:p"))
    p = ps[0]
    cur = ptext(p)
    if cur.strip():
        return replace_text(p, cur, new, ctx)
    rpr = None
    for r in p.iter(qn("w:r")):
        rpr = r.find(qn("w:rPr"))
        break
    run = _mk_run(new, rpr, rtl=False)
    if ctx.marked:
        ins = ctx.mark("w:ins")
        ins.append(run)
        p.append(ins)
    else:
        p.append(run)
    return True


def _tables(doc):
    return list(doc.element.body.iter(qn("w:tbl")))


def _rows(tbl):
    return tbl.findall(qn("w:tr"))


def _cells(tr):
    return tr.findall(qn("w:tc"))


def _ctext(tc):
    return norm(" ".join(ptext(p) for p in tc.iter(qn("w:p"))))


def find_dur(doc, step_name):
    sn = norm(step_name)
    for tbl in _tables(doc):
        rows = _rows(tbl)
        if not rows:
            continue
        head = [_ctext(c) for c in _cells(rows[0])]
        col = next((i for i, h in enumerate(head) if "المدة" in h or "مدة" in h), None)
        if col is None:
            continue
        for tr in rows[1:]:
            cs = _cells(tr)
            if col < len(cs) and any(sn and sn in _ctext(c) for k, c in enumerate(cs) if k != col):
                return cs[col]
    return None


def find_raci(doc, step_name, roles):
    sn = norm(step_name)
    for tbl in _tables(doc):
        rows = _rows(tbl)
        if not rows:
            continue
        head = [_ctext(c) for c in _cells(rows[0])]
        idx = {}
        for ri, role in enumerate(roles):
            for ci, h in enumerate(head):
                if norm(role) and (norm(role) in h or h in norm(role) and h):
                    idx[ri] = ci
                    break
        if len(idx) < max(2, len(roles) // 2 + 1):
            continue
        for tr in rows[1:]:
            cs = _cells(tr)
            if any(sn and sn in _ctext(c) for k, c in enumerate(cs) if k not in idx.values()):
                return cs, idx
    return None, None


def find_heading(doc, words):
    for p in doc.paragraphs:
        t = norm(p.text)
        if t and len(t) <= 60 and any(w in t for w in words):
            return p
    return None


def _new_par(text: str, bold=False, ctx=None, size=None):
    p = OxmlElement("w:p")
    ppr = OxmlElement("w:pPr")
    ppr.append(OxmlElement("w:bidi"))
    p.append(ppr)
    run = _mk_run(text, None, rtl=True)
    if bold:
        run.find(qn("w:rPr")).append(OxmlElement("w:b"))
    if ctx is not None and ctx.marked:
        ins = ctx.mark("w:ins")
        ins.append(run)
        p.append(ins)
        rp = OxmlElement("w:rPr")
        rp.append(ctx.mark("w:ins"))
        ppr.append(rp)
    else:
        p.append(run)
    return p


def _has_drawing(p) -> bool:
    return p.find(".//" + qn("w:drawing")) is not None or p.find(".//" + qn("w:pict")) is not None


def insert_diagram(doc, png: bytes):
    head = find_heading(doc, ["مخطط الإجراء", "مخطط الاجراء", "المخطط"])
    img_par = doc.add_paragraph()
    img_par.alignment = 1
    img_par.add_run().add_picture(io.BytesIO(png), width=Cm(16))
    el = img_par._p
    el.getparent().remove(el)
    if head is None:
        body = doc.element.body
        sect = body.find(qn("w:sectPr"))
        title = _new_par("مخطط الإجراء", bold=True)
        if sect is not None:
            sect.addprevious(title)
            sect.addprevious(el)
        else:
            body.append(title)
            body.append(el)
        return "added_end"
    # استبدال صورة قائمة بعد العنوان مباشرة إن وُجدت
    nxt = head._p.getnext()
    for _ in range(4):
        if nxt is None or nxt.tag != qn("w:p"):
            break
        if _has_drawing(nxt):
            nxt.addnext(el)
            nxt.getparent().remove(nxt)
            return "replaced"
        nxt = nxt.getnext()
    head._p.addnext(el)
    return "inserted"


def build_docx(data: bytes, orig: dict, state: dict, png: bytes | None, marked: bool) -> tuple[bytes, list[str]]:
    """يعيد (الملف، قائمة التعديلات التي لم يمكن وضعها في مكانها وأُدرجت في الملحق)."""
    doc = Document(io.BytesIO(data))
    ctx = Ctx(marked)
    unplaced: list[str] = []
    roles = orig["roles"]
    accepted = [(i, r) for i, r in enumerate(state["recs"]) if r["s"] == 1]

    for _, r in accepted:
        if r["kind"] != "dur":
            continue
        si = r["si"]
        cell = find_dur(doc, orig["steps"][si]["n"])
        if cell is None or not set_cell(cell, r["v"], ctx):
            unplaced.append(f"مدة خطوة «{orig['steps'][si]['n']}»: {r['v']}")
    for _, r in accepted:
        if r["kind"] != "raci":
            continue
        si = r["si"]
        cs, idx = find_raci(doc, orig["steps"][si]["n"], roles)
        new_row = state["steps"][si]["r"]
        old_row = orig["steps"][si]["r"]
        if cs is None:
            unplaced.append(f"مصفوفة RACI لخطوة «{orig['steps'][si]['n']}»: المساءَل «{r['v']}»")
            continue
        for ri, ci in idx.items():
            if ci < len(cs) and new_row[ri] != old_row[ri]:
                set_cell(cs[ci], new_row[ri], ctx)
    for _, r in accepted:
        if r["kind"] != "name":
            continue
        old = r["old"] if isinstance(r.get("old"), str) else orig["steps"][r["si"]]["n"]
        old = orig["steps"][r["si"]]["n"] if orig["steps"][r["si"]]["n"] else old
        done = False
        for p in list(doc.element.body.iter(qn("w:p"))):
            if norm(old) and norm(old) in norm(ptext(p)):
                done = replace_text(p, old, r["v"], ctx) or done
        if not done:
            unplaced.append(f"تسمية الخطوة «{old}» إلى «{r['v']}»")
    defs = [r for _, r in accepted if r["kind"] == "def"]
    if defs:
        head = find_heading(doc, ["التعاريف", "التعريفات", "المصطلحات"])
        if head is None:
            unplaced += [f"تعريف «r['term']»: {r['v']}".replace("r['term']", r["term"]) for r in defs]
        else:
            anchor = head._p
            for r in defs:
                np_ = _new_par(f"{r['term']}: {r['v']}", ctx=ctx)
                anchor.addnext(np_)
                anchor = np_
    unplaced += [r["v"] for _, r in accepted if r["kind"] == "note"]

    diag = None
    if png:
        diag = insert_diagram(doc, png)
    if unplaced:
        body = doc.element.body
        sect = body.find(qn("w:sectPr"))
        items = [_new_par("ملحق: تعديلات مراجعة وثّق", bold=True, ctx=ctx)]
        items += [_new_par(f"• {u}", ctx=ctx) for u in unplaced]
        for it in items:
            (sect.addprevious(it) if sect is not None else body.append(it))
    out = io.BytesIO()
    doc.save(out)
    return out.getvalue(), unplaced
