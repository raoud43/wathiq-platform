"""تقرير الجاهزية (PDF) بهوية وثّق: يلخّص الفحص والقرارات والسجل الكامل."""
import io
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Flowable, Image, KeepTogether, PageBreak, SimpleDocTemplate, Spacer, Table, TableStyle

from . import diagram as dg

FONTS = Path(__file__).resolve().parent.parent / "fonts"
pdfmetrics.registerFont(TTFont("PX", str(FONTS / "PlexArabic-Regular.ttf")))
pdfmetrics.registerFont(TTFont("PXB", str(FONTS / "PlexArabic-Bold.ttf")))

NAVY, GOLD = colors.HexColor("#0F2A43"), colors.HexColor("#C9A227")
OKC, NOC, WARNC, MUTED = colors.HexColor("#15803D"), colors.HexColor("#B91C1C"), colors.HexColor("#B45309"), colors.HexColor("#64748B")
PAGE_W, MARGIN = A4[0], 16 * mm
CW = PAGE_W - 2 * MARGIN
STATUS = {"ok": ("مستوفى", OKC), "no": ("يمنع الإرسال", NOC), "wv": ("معالج بتخطٍّ مبرَّر", WARNC), "warn": ("تنبيه", WARNC), "man": ("يدوي", MUTED)}


def ar(text: str) -> str:
    import arabic_reshaper
    from bidi.algorithm import get_display
    return get_display(arabic_reshaper.reshape(text))


class P(Flowable):
    """فقرة عربية: تلتف على المنطق ثم تُعكس كل سطر على حدة، محاذاة لليمين."""

    def __init__(self, text, size=9.5, bold=False, color=colors.HexColor("#1F2937"), width=None, align="right", leading=None):
        super().__init__()
        self.text, self.size, self.font = str(text or ""), size, "PXB" if bold else "PX"
        self.color, self.w, self.align = color, width, align
        self.leading = leading or size * 1.55
        self.lines: list[str] = []

    def _wrap_lines(self, width):
        out = []
        for para in self.text.split("\n"):
            cur = ""
            for w in para.split():
                t = (cur + " " + w).strip()
                if pdfmetrics.stringWidth(ar(t), self.font, self.size) <= width or not cur:
                    cur = t
                else:
                    out.append(cur)
                    cur = w
            out.append(cur)
        return out

    def wrap(self, aw, ah):
        self.width = self.w or aw
        self.lines = self._wrap_lines(self.width)
        self.height = max(1, len(self.lines)) * self.leading
        return self.width, self.height

    def draw(self):
        c = self.canv
        c.setFont(self.font, self.size)
        c.setFillColor(self.color)
        y = self.height - self.size * 1.1
        for ln in self.lines:
            s = ar(ln)
            if self.align == "right":
                c.drawRightString(self.width, y, s)
            elif self.align == "center":
                c.drawCentredString(self.width / 2, y, s)
            else:
                c.drawString(0, y, s)
            y -= self.leading


class Banner(Flowable):
    def __init__(self, title, sub):
        super().__init__()
        self.title, self.sub = title, sub

    def wrap(self, aw, ah):
        self.width, self.height = CW, 26 * mm
        return self.width, self.height

    def draw(self):
        c = self.canv
        c.setFillColor(NAVY)
        c.roundRect(0, 0, self.width, self.height, 3 * mm, fill=1, stroke=0)
        # الشعار: ثلاثة أقواس مفتوحة وعلامة صح ونقطة ذهبية
        cx, cy = self.width - 17 * mm, self.height / 2
        c.setStrokeColor(colors.white)
        c.setLineWidth(1.6)
        for r, a in ((8.5 * mm, 60), (6 * mm, 60), (3.5 * mm, 60)):
            c.arc(cx - r, cy - r, cx + r, cy + r, 20 + a / 2, 300 - a)
        c.setStrokeColor(GOLD)
        c.setLineWidth(2)
        p = c.beginPath()
        p.moveTo(cx - 1.8 * mm, cy)
        p.lineTo(cx - .4 * mm, cy - 1.6 * mm)
        p.lineTo(cx + 2.2 * mm, cy + 1.8 * mm)
        c.drawPath(p, stroke=1, fill=0)
        c.setFillColor(GOLD)
        c.circle(cx + 9 * mm, cy + 6.5 * mm, 1.1 * mm, fill=1, stroke=0)
        c.setFillColor(colors.white)
        c.setFont("PXB", 17)
        c.drawRightString(self.width - 30 * mm, cy + 2 * mm, ar(self.title))
        c.setFont("PX", 9.5)
        c.setFillColor(colors.HexColor("#CBD5E1"))
        c.drawRightString(self.width - 30 * mm, cy - 6 * mm, ar(self.sub))
        c.setFillColor(GOLD)
        c.setFont("PXB", 10)
        c.drawString(8 * mm, cy - 1 * mm, "Wathiq")


def tbl(rows, widths, head=True, zebra=True, extra=None):
    """جدول RTL: نعكس ترتيب الأعمدة ليكون العمود الأول يمينًا."""
    rows = [list(reversed(r)) for r in rows]
    widths = list(reversed(widths))
    t = Table(rows, colWidths=widths, repeatRows=1 if head else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("GRID", (0, 0), (-1, -1), .4, colors.HexColor("#CBD5E1")),
          ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
          ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5)]
    if head:
        st += [("BACKGROUND", (0, 0), (-1, 0), NAVY)]
    if zebra:
        for i in range(1 if head else 0, len(rows)):
            if i % 2 == 0:
                st.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#F1F5F9")))
    t.setStyle(TableStyle(st + (extra or [])))
    return t


def H(text):
    return KeepTogether([Spacer(1, 5 * mm), P(text, 13, True, NAVY), Spacer(1, 1.5 * mm)])


def hd(text, w):
    return P(text, 9, True, colors.white, width=w)


def fmt(dt) -> str:
    if not dt:
        return "—"
    if dt.tzinfo is None:
        from datetime import timezone
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(ZoneInfo("Asia/Riyadh")).strftime("%Y/%m/%d %H:%M")


def _footer(c, doc):
    c.saveState()
    c.setFont("PX", 8)
    c.setFillColor(MUTED)
    c.drawString(MARGIN, 9 * mm, f"Wathiq · {doc.page}")
    c.drawRightString(PAGE_W - MARGIN, 9 * mm, ar("تقرير جاهزية صادر آليًا من منصة وثّق، ولا يغني عن مراجعة مختص التميز"))
    c.restoreState()


def build_report(*, proc, ver, submitter, orig: dict, state: dict, check: dict, events: list, org: str) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=14 * mm, bottomMargin=16 * mm,
                            title=f"تقرير جاهزية: {proc.title}", author="Wathiq")
    S = [Banner("تقرير جاهزية الدليل الإجرائي", org), Spacer(1, 5 * mm)]

    info = [("اسم الإجراء", proc.title), ("السفير", f"{submitter.name} · {submitter.dept or '—'}"), ("الملف", f"{ver.file_name} (إصدار {ver.n})"),
            ("النموذج الذكي", ver.ai_model or "—"), ("تاريخ التقرير", fmt(datetime.utcnow()))]
    S.append(tbl([[P(k, 9, True, width=CW * .22), P(v, 9.5, width=CW * .78 - 12)] for k, v in info], [CW * .78, CW * .22], head=False, zebra=True))

    # الجاهزية
    pct = check["pct"]
    col = OKC if pct >= 80 else (WARNC if pct >= 50 else NOC)
    S.append(Spacer(1, 4 * mm))
    S.append(tbl([[P(f"{pct}%", 26, True, col, width=CW * .2, align="center"),
                   P(f"بنود مستوفاة: {check['ok']} من {check['total']}\nبنود تمنع الإرسال: {check['no']}\nمعالجة بتخطٍّ: {check['wv']}\nبنود يدوية للمختص: {check['man']}", 10, width=CW * .8 - 12)]],
                 [CW * .8, CW * .2], head=False, zebra=False, extra=[("BOX", (0, 0), (-1, -1), 1, col)]))

    # الفحص
    S.append(H("نتائج نموذج فحص الدليل"))
    rows = [[hd("البند", CW * .38), hd("الحالة", CW * .14), hd("التفصيل", CW * .48 - 12)]]
    ex = []
    for it in check["items"]:
        if it.get("head"):
            rows.append([P(f"{it['id']}. {it['t']}", 9, True, NAVY, width=CW * .38 - 10), "", ""])
            ex.append(("BACKGROUND", (0, len(rows) - 1), (-1, len(rows) - 1), colors.HexColor("#E5F3FB")))
            continue
        lab, c = STATUS[it["s"]]
        rows.append([P(f"{it['id']} {it['t']}", 9, width=CW * .38 - 10), P(lab, 9, True, c, width=CW * .14 - 10), P(it["d"] or "—", 8.5, width=CW * .48 - 10, color=MUTED)])
    S.append(tbl(rows, [CW * .38, CW * .14, CW * .48], extra=ex))

    # الملاحظات والقرارات
    S.append(H("ملاحظات المراجع الذكي وقرارات السفير"))
    recs = state["recs"]
    if recs:
        rows = [[hd("الملاحظة", CW * .4), hd("المقترح", CW * .24), hd("القرار", CW * .12), hd("السبب", CW * .24 - 12)]]
        for r in recs:
            dec = {0: ("لم يُبتّ", WARNC), 1: ("قُبلت", OKC), 2: ("تُخطيت", NOC)}[r["s"]]
            rows.append([P(f"{r['ll']}: {r['c'] and ''}{r['t']}", 8.5, width=CW * .4 - 10), P(r["v"], 8.5, width=CW * .24 - 10),
                         P(dec[0], 8.5, True, dec[1], width=CW * .12 - 10), P(r.get("sr") or "—", 8.5, width=CW * .24 - 10, color=MUTED)])
        S.append(tbl(rows, [CW * .4, CW * .24, CW * .12, CW * .24]))
    else:
        S.append(P("لم يجد المراجع الذكي ملاحظات.", 9.5))

    # RACI قبل وبعد
    S.append(H("مصفوفة RACI قبل التعديل وبعده"))
    roles = state["roles"]
    n = len(roles)
    first = CW * .26
    cw = (CW - first) / n
    rows = [[hd("الخطوة", first)] + [hd(r, cw - 10) for r in roles]]
    ex = []
    for si, st in enumerate(state["steps"]):
        row = [P(f"{si+1}. {st['n']}", 8.5, width=first - 10)]
        for ri in range(n):
            o, nw = orig["steps"][si]["r"][ri] if si < len(orig["steps"]) else "", st["r"][ri]
            txt = nw or "—" if o == nw else f"{o or '—'} ← {nw or '—'}"
            row.append(P(txt, 9, o != nw, OKC if o != nw else colors.HexColor("#1F2937"), width=cw - 10, align="center"))
        rows.append(row)
    S.append(tbl(rows, [first] + [cw] * n))

    # المخطط
    S.append(H("مخطط الإجراء قبل التعديل وبعده"))
    for label, st_ in (("قبل", orig), ("بعد", state)):
        lay = dg.layout(st_["roles"], st_["steps"], st_.get("gw", -1))
        png = dg.to_png(lay, 1.6)
        h = CW * lay["h"] / lay["w"]
        S.append(KeepTogether([P(label + " التعديل", 10, True, NAVY), Spacer(1, 1 * mm), Image(io.BytesIO(png), width=CW, height=h), Spacer(1, 3 * mm)]))

    # السجل
    S.append(H("سجل العمليات"))
    if events:
        rows = [[hd("الوقت", CW * .2), hd("العملية", CW * .8 - 12)]]
        for e in events:
            rows.append([P(fmt(e.at), 8.5, width=CW * .2 - 10, color=MUTED), P(e.text, 8.5, width=CW * .8 - 10)])
        S.append(tbl(rows, [CW * .2, CW * .8]))
    else:
        S.append(P("لا توجد عمليات مسجلة.", 9.5))

    # تحتاج مختص
    S.append(H("يحتاج انتباه مختص التميز"))
    rows_ = [it for it in check["items"] if not it.get("head")]
    todo = [it["t"] + " (يدوي)" for it in rows_ if it["s"] == "man"]
    todo += [f"{it['t']}: {it['d']}" for it in rows_ if it["s"] in ("warn", "no") and it["d"]]
    todo += [f"تخطّى السفير «{r['ll']}» والسبب: {r.get('sr')}" for r in recs if r["s"] == 2]
    for t in todo:
        S.append(P("• " + t, 9.5))
    doc.build(S, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()
