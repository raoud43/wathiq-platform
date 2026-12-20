"""مخطط المسارات (Swimlane): تُحسب الأشكال مرة واحدة ثم تُرسم SVG للشاشة وPNG للملف والتقرير."""
import io
from functools import lru_cache
from html import escape
from pathlib import Path

FONTS = Path(__file__).resolve().parent.parent / "fonts"
T, H, BW, BH, L = 34, 76, 104, 48, 56
NAVY, GOLD, INK, LINE, LANE_A, LANE_B = "#0F2A43", "#C9A227", "#1F2937", "#64748B", "#F1F5F9", "#FFFFFF"


def lane_of(step: dict) -> int:
    r = step["r"]
    if "R" in r:
        return r.index("R")
    if "A" in r:
        return r.index("A")
    return 0


def layout(roles: list[str], steps: list[dict], gw: int = -1) -> dict:
    n = len(steps)
    has_gw = 0 <= gw < n - 1
    cols = n + (3 if has_gw else 2)
    W = max(1000, cols * 114 + 56)
    cw = (W - L) / cols
    Hh = T + len(roles) * H

    def X(c):
        return W - L - (c + .5) * cw

    def Y(lane):
        return T + lane * H + H / 2

    def col_of(i):
        return 1 + i + (1 if has_gw and i > gw else 0)

    shapes = []
    for i, role in enumerate(roles):
        shapes.append({"t": "lane", "y": T + i * H, "h": H, "text": role, "alt": i % 2})
    first = Y(lane_of(steps[0])) if steps else Y(0)
    last = Y(lane_of(steps[-1])) if steps else Y(0)
    shapes.append({"t": "start", "x": X(0), "y": first})
    pos = []
    for i, s in enumerate(steps):
        x, y = X(col_of(i)), Y(lane_of(s))
        pos.append((x, y))
        shapes.append({"t": "box", "x": x, "y": y, "w": BW, "h": BH, "text": s["n"], "n": i + 1})
    gx = gy = None
    if has_gw:
        gx, gy = X(gw + 2), Y(lane_of(steps[gw]))
        shapes.append({"t": "gw", "x": gx, "y": gy, "text": "معتمد؟"})
    ex = X(cols - 1)
    shapes.append({"t": "end", "x": ex, "y": last})

    def edge(a, b, label=""):
        (x1, y1), (x2, y2) = a, b
        mx = (x1 + x2) / 2
        pts = [(x1, y1), (mx, y1), (mx, y2), (x2, y2)] if y1 != y2 else [(x1, y1), (x2, y2)]
        e = {"t": "edge", "pts": pts, "label": label}
        if label:
            e["lx"], e["ly"] = x1 - 16, y1 - 9
        shapes.append(e)

    if steps:
        edge((first and X(0) - 12, first), (pos[0][0] + BW / 2, pos[0][1]))
    for i in range(n - 1):
        if has_gw and i == gw:
            edge((pos[i][0] - BW / 2, pos[i][1]), (gx + 24, gy))
            edge((gx - 24, gy), (pos[i + 1][0] + BW / 2, pos[i + 1][1]), "نعم")
        else:
            edge((pos[i][0] - BW / 2, pos[i][1]), (pos[i + 1][0] + BW / 2, pos[i + 1][1]))
    if steps:
        edge((pos[-1][0] - BW / 2, pos[-1][1]), (ex + 12, last))
    if has_gw:
        lb = max(0, gw - 1)
        top = T + 6
        shapes.append({"t": "edge", "label": "لا", "lx": gx + 14, "ly": gy - 34,
                       "pts": [(gx, gy - 24), (gx, top), (pos[lb][0], top), (pos[lb][0], pos[lb][1] - BH / 2)]})
    return {"w": W, "h": Hh, "shapes": shapes}


def _wrap(text: str, measure, maxw: float) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if measure(t) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:3]


def _approx(t: str) -> float:
    return len(t) * 6.2


def to_svg(lay: dict) -> str:
    W, Hh = lay["w"], lay["h"]
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Hh}" width="{W}" height="{Hh}" direction="rtl" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif">',
         '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="%s"/></marker></defs>' % LINE,
         f'<rect width="{W}" height="{Hh}" fill="{LANE_B}"/>']
    for s in lay["shapes"]:
        t = s["t"]
        if t == "lane":
            o.append(f'<rect x="0" y="{s["y"]}" width="{W}" height="{s["h"]}" fill="{LANE_A if s["alt"] else LANE_B}" stroke="#CBD5E1"/>')
            o.append(f'<rect x="{W-L}" y="{s["y"]}" width="{L}" height="{s["h"]}" fill="{NAVY}"/>')
            ls = _wrap(s["text"], _approx, 10)
            ls = s["text"].split()[:3] if len(ls) > 3 else ls
            ls = _wrap(s["text"], lambda x: len(x) * 5.4, L - 8)
            y0 = s["y"] + s["h"] / 2 - (len(ls) - 1) * 7
            for k, ln in enumerate(ls):
                o.append(f'<text x="{W-L/2}" y="{y0+k*14}" text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="700" fill="#fff">{escape(ln)}</text>')
    for s in lay["shapes"]:
        t = s["t"]
        if t == "edge":
            d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in s["pts"])
            o.append(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="1.4" marker-end="url(#ar)"/>')
            if s.get("label"):
                lx = s.get("lx", (s["pts"][0][0] + s["pts"][-1][0]) / 2)
                ly = s.get("ly", s["pts"][0][1] - 8)
                o.append(f'<text x="{lx:.1f}" y="{ly:.1f}" text-anchor="middle" font-size="10" fill="{LINE}">{escape(s["label"])}</text>')
    for s in lay["shapes"]:
        t = s["t"]
        if t == "box":
            x, y = s["x"], s["y"]
            o.append(f'<rect x="{x-BW/2:.1f}" y="{y-BH/2:.1f}" width="{BW}" height="{BH}" rx="6" fill="#fff" stroke="{NAVY}" stroke-width="1.6"/>')
            ls = _wrap(s["text"], lambda a: len(a) * 5.6, BW - 12)
            y0 = y - (len(ls) - 1) * 6.5
            for k, ln in enumerate(ls):
                o.append(f'<text x="{x:.1f}" y="{y0+k*13:.1f}" text-anchor="middle" dominant-baseline="middle" font-size="10.5" fill="{INK}">{escape(ln)}</text>')
            o.append(f'<circle cx="{x+BW/2-2:.1f}" cy="{y-BH/2+2:.1f}" r="8" fill="{GOLD}"/><text x="{x+BW/2-2:.1f}" y="{y-BH/2+2.5:.1f}" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="700" fill="{NAVY}">{s["n"]}</text>')
        elif t == "start":
            o.append(f'<circle cx="{s["x"]:.1f}" cy="{s["y"]:.1f}" r="11" fill="{NAVY}"/>')
        elif t == "end":
            o.append(f'<circle cx="{s["x"]:.1f}" cy="{s["y"]:.1f}" r="11" fill="#fff" stroke="{NAVY}" stroke-width="3"/><circle cx="{s["x"]:.1f}" cy="{s["y"]:.1f}" r="5" fill="{NAVY}"/>')
        elif t == "gw":
            x, y = s["x"], s["y"]
            o.append(f'<path d="M{x+24:.1f} {y:.1f} L{x:.1f} {y-24:.1f} L{x-24:.1f} {y:.1f} L{x:.1f} {y+24:.1f}z" fill="#FFF7DB" stroke="{GOLD}" stroke-width="1.8"/>')
            o.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="middle" dominant-baseline="middle" font-size="9" fill="{INK}">{escape(s["text"])}</text>')
    o.append("</svg>")
    return "\n".join(o)


@lru_cache(maxsize=8)
def _font(bold: bool, size: int):
    from PIL import ImageFont
    return ImageFont.truetype(str(FONTS / ("PlexArabic-Bold.ttf" if bold else "PlexArabic-Regular.ttf")), size, layout_engine=ImageFont.Layout.BASIC)


def shape_ar(text: str) -> str:
    import arabic_reshaper
    from bidi.algorithm import get_display
    return get_display(arabic_reshaper.reshape(text))


def to_png(lay: dict, scale: float = 2.0) -> bytes:
    from PIL import Image, ImageDraw
    W, Hh = lay["w"], lay["h"]
    S = scale
    im = Image.new("RGB", (int(W * S), int(Hh * S)), "white")
    d = ImageDraw.Draw(im)

    def tx(x, y, text, size=10.5, bold=False, fill=INK):
        f = _font(bold, int(size * S))
        d.text((x * S, y * S), shape_ar(text), font=f, fill=fill, anchor="mm")

    def meas(f):
        return lambda t: _font(False, int(10.5 * S)).getlength(shape_ar(t)) / S

    def lines(text, maxw, size=10.5, bold=False):
        f = _font(bold, int(size * S))
        return _wrap(text, lambda t: f.getlength(shape_ar(t)) / S, maxw)

    def poly(pts, fill=None, outline=None, width=1):
        d.polygon([(x * S, y * S) for x, y in pts], fill=fill, outline=outline, width=int(width * S))

    for s in lay["shapes"]:
        if s["t"] == "lane":
            d.rectangle([0, s["y"] * S, W * S, (s["y"] + s["h"]) * S], fill=LANE_A if s["alt"] else LANE_B, outline="#CBD5E1")
            d.rectangle([(W - L) * S, s["y"] * S, W * S, (s["y"] + s["h"]) * S], fill=NAVY)
            ls = lines(s["text"], L - 8, 10.5, True)
            y0 = s["y"] + s["h"] / 2 - (len(ls) - 1) * 7
            for k, ln in enumerate(ls):
                tx(W - L / 2, y0 + k * 14, ln, 10.5, True, "white")
    for s in lay["shapes"]:
        if s["t"] == "edge":
            pts = s["pts"]
            d.line([(x * S, y * S) for x, y in pts], fill=LINE, width=int(1.4 * S))
            (x1, y1), (x2, y2) = pts[-2], pts[-1]
            dx, dy = x2 - x1, y2 - y1
            ln = (dx * dx + dy * dy) ** .5 or 1
            ux, uy = dx / ln, dy / ln
            poly([(x2, y2), (x2 - 8 * ux + 4 * uy, y2 - 8 * uy - 4 * ux), (x2 - 8 * ux - 4 * uy, y2 - 8 * uy + 4 * ux)], fill=LINE)
            if s.get("label"):
                tx(s.get("lx", (pts[0][0] + pts[-1][0]) / 2), s.get("ly", pts[0][1] - 8), s["label"], 10, False, LINE)
    for s in lay["shapes"]:
        t = s["t"]
        if t == "box":
            x, y = s["x"], s["y"]
            d.rounded_rectangle([(x - BW / 2) * S, (y - BH / 2) * S, (x + BW / 2) * S, (y + BH / 2) * S], radius=6 * S, fill="white", outline=NAVY, width=int(1.6 * S))
            ls = lines(s["text"], BW - 12)
            y0 = y - (len(ls) - 1) * 6.5
            for k, ln in enumerate(ls):
                tx(x, y0 + k * 13, ln)
            cx, cy = x + BW / 2 - 2, y - BH / 2 + 2
            d.ellipse([(cx - 8) * S, (cy - 8) * S, (cx + 8) * S, (cy + 8) * S], fill=GOLD)
            d.text((cx * S, cy * S), str(s["n"]), font=_font(True, int(9 * S)), fill=NAVY, anchor="mm")
        elif t == "start":
            d.ellipse([(s["x"] - 11) * S, (s["y"] - 11) * S, (s["x"] + 11) * S, (s["y"] + 11) * S], fill=NAVY)
        elif t == "end":
            d.ellipse([(s["x"] - 11) * S, (s["y"] - 11) * S, (s["x"] + 11) * S, (s["y"] + 11) * S], fill="white", outline=NAVY, width=int(3 * S))
            d.ellipse([(s["x"] - 5) * S, (s["y"] - 5) * S, (s["x"] + 5) * S, (s["y"] + 5) * S], fill=NAVY)
        elif t == "gw":
            x, y = s["x"], s["y"]
            poly([(x + 24, y), (x, y - 24), (x - 24, y), (x, y + 24)], fill="#FFF7DB", outline=GOLD, width=2)
            tx(x, y, s["text"], 9)
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def build(state: dict) -> dict:
    return layout(state["roles"], state["steps"], state.get("gw", -1))
