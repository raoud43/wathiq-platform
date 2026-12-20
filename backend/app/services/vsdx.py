"""ملف Visio (.vsdx) من قالب الإدارة: نُبقي حزمة القالب (الأنماط والثيم والأشكال الرئيسية) ونستبدل محتوى الصفحة بمخططنا."""
import io
import re
import zipfile
from html import escape
from pathlib import Path

from .diagram import BH, BW, L, T, layout

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template.vsdx"
K = 96.0  # بكسل لكل بوصة
NS = "http://schemas.microsoft.com/office/visio/2012/main"
M = 0.6  # هامش الصفحة بالبوصة


class Page:
    def __init__(self, h_in: float):
        self.h = h_in
        self.id = 0
        self.out: list[str] = []

    def nid(self) -> int:
        self.id += 1
        return self.id

    def X(self, px: float) -> float:
        return M + px / K

    def Y(self, py: float) -> float:
        return self.h - M - py / K

    def shape(self, cx, cy, w, h, geom, text="", fill=None, line="#000000", lw=0.01, size=0.1, bold=False, color="#000000",
              angle=0.0, arrow=False, dash=False):
        """cx, cy: مركز الشكل بالبكسل (محور y لأسفل). geom: صفوف هندسية بإحداثيات محلية بالبوصة."""
        i = self.nid()
        c = [f"<Cell N='PinX' V='{self.X(cx):.4f}'/>", f"<Cell N='PinY' V='{self.Y(cy):.4f}'/>",
             f"<Cell N='Width' V='{w:.4f}'/>", f"<Cell N='Height' V='{h:.4f}'/>",
             f"<Cell N='LocPinX' V='{w / 2:.4f}'/>", f"<Cell N='LocPinY' V='{h / 2:.4f}'/>"]
        c += [f"<Cell N='FillPattern' V='{1 if fill else 0}'/>"]
        if fill:
            c += [f"<Cell N='FillForegnd' V='{fill}'/>"]
        c += [f"<Cell N='LinePattern' V='{0 if line is None else (2 if dash else 1)}'/>", f"<Cell N='LineWeight' V='{lw}'/>"]
        if line:
            c += [f"<Cell N='LineColor' V='{line}'/>"]
        if arrow:
            c += ["<Cell N='EndArrow' V='13'/>", "<Cell N='EndArrowSize' V='2'/>"]
        if angle:
            c += [f"<Cell N='TxtAngle' V='{angle}'/>"]
        c += ["<Cell N='TxtPinX' V='%.4f' F='Width*0.5'/>" % (w / 2), "<Cell N='TxtPinY' V='%.4f' F='Height*0.5'/>" % (h / 2),
              "<Cell N='TxtWidth' V='%.4f' F='Width*1'/>" % w, "<Cell N='TxtHeight' V='%.4f' F='Height*1'/>" % h,
              "<Cell N='TxtLocPinX' V='%.4f' F='TxtWidth*0.5'/>" % (w / 2), "<Cell N='TxtLocPinY' V='%.4f' F='TxtHeight*0.5'/>" % (h / 2),
              "<Cell N='VerticalAlign' V='1'/>"]
        sec = "<Section N='Geometry' IX='0'>" + "".join(geom) + "</Section>"
        if text:
            sec += (f"<Section N='Character'><Row IX='0'><Cell N='Size' V='{size}'/><Cell N='Color' V='{color}'/>"
                    f"<Cell N='Style' V='{1 if bold else 0}'/><Cell N='LangID' V='1025'/></Row></Section>"
                    "<Section N='Paragraph'><Row IX='0'><Cell N='HorzAlign' V='1'/><Cell N='BidiMode' V='1'/></Row></Section>")
        t = f"<Text>{escape(text)}</Text>" if text else ""
        self.out.append(f"<Shape ID='{i}' Type='Shape'>{''.join(c)}{sec}{t}</Shape>")

    def rect(self, cx, cy, w_px, h_px, **kw):
        w, h = w_px / K, h_px / K
        g = ["<Row T='MoveTo' IX='1'><Cell N='X' V='0'/><Cell N='Y' V='0'/></Row>",
             f"<Row T='LineTo' IX='2'><Cell N='X' V='{w:.4f}'/><Cell N='Y' V='0'/></Row>",
             f"<Row T='LineTo' IX='3'><Cell N='X' V='{w:.4f}'/><Cell N='Y' V='{h:.4f}'/></Row>",
             f"<Row T='LineTo' IX='4'><Cell N='X' V='0'/><Cell N='Y' V='{h:.4f}'/></Row>",
             "<Row T='LineTo' IX='5'><Cell N='X' V='0'/><Cell N='Y' V='0'/></Row>"]
        self.shape(cx, cy, w, h, g, **kw)

    def diamond(self, cx, cy, w_px, h_px, **kw):
        w, h = w_px / K, h_px / K
        g = [f"<Row T='MoveTo' IX='1'><Cell N='X' V='{w / 2:.4f}'/><Cell N='Y' V='0'/></Row>",
             f"<Row T='LineTo' IX='2'><Cell N='X' V='{w:.4f}'/><Cell N='Y' V='{h / 2:.4f}'/></Row>",
             f"<Row T='LineTo' IX='3'><Cell N='X' V='{w / 2:.4f}'/><Cell N='Y' V='{h:.4f}'/></Row>",
             f"<Row T='LineTo' IX='4'><Cell N='X' V='0'/><Cell N='Y' V='{h / 2:.4f}'/></Row>",
             f"<Row T='LineTo' IX='5'><Cell N='X' V='{w / 2:.4f}'/><Cell N='Y' V='0'/></Row>"]
        self.shape(cx, cy, w, h, g, **kw)

    def circle(self, cx, cy, r_px, **kw):
        d = 2 * r_px / K
        g = [f"<Row T='Ellipse' IX='1'><Cell N='X' V='{d / 2:.4f}'/><Cell N='Y' V='{d / 2:.4f}'/><Cell N='A' V='{d:.4f}'/>"
             f"<Cell N='B' V='{d / 2:.4f}'/><Cell N='C' V='{d / 2:.4f}'/><Cell N='D' V='{d:.4f}'/></Row>"]
        self.shape(cx, cy, d, d, g, **kw)

    def poly(self, pts, **kw):
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        w, h = max(x1 - x0, 0.01) / K, max(y1 - y0, 0.01) / K
        g = []
        for k, (x, y) in enumerate(pts):
            lx, ly = (x - x0) / K, (y1 - y) / K  # y محلي يصعد لأعلى
            g.append(f"<Row T='{'MoveTo' if k == 0 else 'LineTo'}' IX='{k + 1}'><Cell N='X' V='{lx:.4f}'/><Cell N='Y' V='{ly:.4f}'/></Row>")
        self.shape((x0 + x1) / 2, (y0 + y1) / 2, w, h, ["<Cell N='NoFill' V='1'/>"] and g, arrow=True, **kw)

    def label(self, cx, cy, text, size=0.09):
        self.rect(cx, cy, max(30, len(text) * 7), 16, text=text, size=size, line=None, color="#444444")


def build_page(title: str, roles: list[str], steps: list[dict], gw: int = -1) -> tuple[str, float, float]:
    lay = layout(roles, steps, gw)
    W, Hh = lay["w"], lay["h"]
    pw, ph = W / K + 2 * M, Hh / K + 2 * M
    p = Page(ph)
    # عنوان الإجراء (شريط علوي كما في القالب)
    p.rect(W / 2, T / 2, W, T, text=title, size=0.14, bold=True, fill="#FFFFFF")
    for s in lay["shapes"]:
        if s["t"] == "lane":
            cy = s["y"] + s["h"] / 2
            p.rect((W - L) / 2, cy, W - L, s["h"], fill="#FFFFFF" if not s["alt"] else "#F3F7FA")
            p.rect(W - L / 2, cy, L, s["h"], text=s["text"], size=0.095, bold=True, fill="#FFFFFF", angle=-1.5708)
    for s in lay["shapes"]:
        t = s["t"]
        if t == "edge":
            p.poly(s["pts"])
            if s.get("label"):
                p.label(s.get("lx", s["pts"][0][0]), s.get("ly", s["pts"][0][1] - 8), s["label"])
    for s in lay["shapes"]:
        t = s["t"]
        if t == "box":
            p.rect(s["x"], s["y"], BW, BH, text=f"{s['n']}. {s['text']}", size=0.09, fill="#FFFFFF")
        elif t == "gw":
            p.diamond(s["x"], s["y"], 52, 52, text=s["text"], size=0.085, fill="#FFFFFF")
        elif t == "start":
            p.circle(s["x"], s["y"], 11, fill="#C5E0B4")
        elif t == "end":
            p.circle(s["x"], s["y"], 11, fill="#000000")
    xml = (f"<?xml version='1.0' encoding='utf-8' ?>\n<PageContents xmlns='{NS}' xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships' "
           f"xml:space='preserve'><Shapes>{''.join(p.out)}</Shapes></PageContents>")
    return xml, pw, ph


def build_vsdx(title: str, roles: list[str], steps: list[dict], gw: int = -1) -> bytes:
    page, pw, ph = build_page(title, roles, steps, gw)
    zin = zipfile.ZipFile(TEMPLATE)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for it in zin.infolist():
            n = it.filename
            if n.endswith("/") or n == "docProps/thumbnail.emf":
                continue
            data = zin.read(n)
            if n == "visio/pages/page1.xml":
                data = page.encode("utf8")
            elif n == "visio/pages/pages.xml":
                s = data.decode("utf8")
                s = re.sub(r"(<Cell N='PageWidth' V=')[^']*'", rf"\g<1>{pw:.4f}'", s)
                s = re.sub(r"(<Cell N='PageHeight' V=')[^']*'", rf"\g<1>{ph:.4f}'", s)
                s = re.sub(r"ViewCenterX='[^']*'", f"ViewCenterX='{pw / 2:.4f}'", s)
                s = re.sub(r"ViewCenterY='[^']*'", f"ViewCenterY='{ph / 2:.4f}'", s)
                data = s.encode("utf8")
            elif n == "visio/windows.xml":
                s = data.decode("utf8")
                s = re.sub(r"ViewCenterX='[^']*'", f"ViewCenterX='{pw / 2:.4f}'", s)
                s = re.sub(r"ViewCenterY='[^']*'", f"ViewCenterY='{ph / 2:.4f}'", s)
                data = s.encode("utf8")
            elif n == "_rels/.rels":
                data = re.sub(rb'<Relationship Id="rId2"[^>]*thumbnail[^>]*/>', b"", data)
            z.writestr(n, data)
    return out.getvalue()
