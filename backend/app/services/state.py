"""حالة المراجعة: تطبيق توصية، تخطيها، التراجع عنها، وتعديل مصفوفة RACI يدويًا."""
import copy

LETTERS = ("R", "A", "C", "I", "")


def new_state(norm: dict) -> dict:
    st = copy.deepcopy(norm)
    st["notes_extra"] = []
    return st


def original_of(norm: dict) -> dict:
    return {"title": norm["title"], "roles": norm["roles"], "steps": copy.deepcopy(norm["steps"]),
            "defs": copy.deepcopy(norm["defs"]), "gw": norm["gw"]}


class StateError(ValueError):
    pass


def _rec(st: dict, i: int) -> dict:
    if not (0 <= i < len(st["recs"])):
        raise StateError("التوصية غير موجودة")
    return st["recs"][i]


def apply_rec(st: dict, i: int) -> str:
    r = _rec(st, i)
    if r["s"] == 1:
        raise StateError("التوصية مطبقة مسبقًا")
    k, si, v = r["kind"], r["si"], r["v"]
    steps = st["steps"]
    if k == "raci":
        step = steps[si]
        r["old"] = list(step["r"])
        idx = st["roles"].index(v)
        step["r"] = ["" if x == "A" else x for x in step["r"]]
        step["r"][idx] = "A"
        text = f"عُدّلت مصفوفة RACI في خطوة «{step['n']}»: المساءَل الآن «{v}»"
    elif k == "dur":
        r["old"] = steps[si]["d"]
        steps[si]["d"] = v
        text = f"أُضيفت مدة «{v}» لخطوة «{steps[si]['n']}»"
    elif k == "name":
        r["old"] = steps[si]["n"]
        steps[si]["n"] = v
        text = f"أُعيدت تسمية الخطوة «{r['old']}» إلى «{v}»"
    elif k == "def":
        r["old"] = None
        st["defs"].append([r["term"], v])
        text = f"أُضيف تعريف «{r['term']}»"
    else:
        r["old"] = None
        st["notes_extra"].append(v)
        text = f"قُبلت التوصية العامة: {v}"
    r["s"] = 1
    r.pop("sr", None)
    return text


def undo_rec(st: dict, i: int) -> str:
    r = _rec(st, i)
    if r["s"] == 0:
        raise StateError("لا شيء للتراجع عنه")
    if r["s"] == 1:
        k, si = r["kind"], r["si"]
        if k == "raci":
            st["steps"][si]["r"] = list(r["old"])
        elif k == "dur":
            st["steps"][si]["d"] = r["old"]
        elif k == "name":
            st["steps"][si]["n"] = r["old"]
        elif k == "def":
            st["defs"] = [d for d in st["defs"] if d[0] != r["term"] or d[1] != r["v"]]
        else:
            if r["v"] in st["notes_extra"]:
                st["notes_extra"].remove(r["v"])
        r.pop("old", None)
    r["s"] = 0
    r.pop("sr", None)
    return f"تُراجع عن قرار التوصية «{r['ll']}»"


def skip_rec(st: dict, i: int, reason: str) -> str:
    r = _rec(st, i)
    reason = (reason or "").strip()
    if len(reason) < 3:
        raise StateError("سبب التخطي مطلوب")
    if r["s"] == 1:
        undo_rec(st, i)
    r["s"] = 2
    r["sr"] = reason[:300]
    return f"تُخطيت التوصية «{r['ll']}» والسبب: {r['sr']}"


def set_raci(st: dict, si: int, ri: int, val: str) -> str:
    if val not in LETTERS:
        raise StateError("رمز غير صالح")
    if not (0 <= si < len(st["steps"])) or not (0 <= ri < len(st["roles"])):
        raise StateError("خلية غير موجودة")
    step = st["steps"][si]
    old = step["r"][ri]
    step["r"][ri] = val
    return f"عُدّلت خلية RACI («{step['n']}» × «{st['roles'][ri]}»): «{old or '—'}» إلى «{val or '—'}»"


def edit_value(st: dict, i: int, value: str) -> None:
    """السفير يعدّل نص الاقتراح قبل تطبيقه."""
    r = _rec(st, i)
    if r["s"] == 1:
        raise StateError("التوصية مطبقة مسبقًا")
    if r["kind"] == "raci" and value not in st["roles"]:
        raise StateError("اختر دورًا موجودًا في المصفوفة")
    r["v"] = value[:300]
