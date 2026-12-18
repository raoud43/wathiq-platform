"""نموذج فحص الدليل الإجرائي: بنود تُفحص آليًا وبنود تبقى يدوية للمختص."""

AUTO_SECTIONS = {
    "intro": "المقدمة", "goal": "الهدف", "defs": "التعاريف", "card": "بطاقة الإجراء",
    "forms": "النماذج", "kpi": "مؤشرات الأداء", "raci": "مصفوفة RACI",
    "steps": "خطوات الإجراء", "diagram": "مخطط الإجراء",
}


def run_checklist(state: dict, analysis: dict, sections: list[dict]) -> dict:
    items = []

    def add(group, text, status, detail="", rec=None):
        items.append({"g": group, "t": text, "s": status, "d": detail, "rec": rec})

    recs = state["recs"]

    def pending(kind):
        return [i for i, r in enumerate(recs) if r["kind"] == kind and r["s"] == 0]

    def skipped(kind):
        return [i for i, r in enumerate(recs) if r["kind"] == kind and r["s"] == 2]

    # الأقسام
    found = {s["key"]: s["found"] for s in sections or []}
    for key, label in AUTO_SECTIONS.items():
        if not sections:
            break
        ok = found.get(key, False)
        if key == "diagram":
            add("الأقسام", f"قسم «{label}»", "ok" if ok else "warn",
                "" if ok else "لم يُعثر على عنوان القسم؛ سيُدرج وثّق المخطط في الملف المحدّث.")
        elif key in ("intro", "goal", "defs", "steps", "raci"):
            add("الأقسام", f"قسم «{label}»", "ok" if ok else "no",
                "" if ok else f"قسم «{label}» غير موجود في الدليل.")
        else:
            add("الأقسام", f"قسم «{label}»", "ok" if ok else "warn", "" if ok else "لم يُعثر على القسم.")

    # الحوكمة
    bad = [i for i, s in enumerate(state["steps"]) if s["r"].count("A") != 1]
    add("الحوكمة", "لكل خطوة مساءَل واحد (A) فقط", "ok" if not bad else "no",
        "" if not bad else "خطوات بلا مساءَل واحد: " + "، ".join(str(i + 1) for i in bad),
        next(iter(pending("raci")), None) if bad else None)
    nr = [i for i, s in enumerate(state["steps"]) if "R" not in s["r"]]
    add("الحوكمة", "لكل خطوة منفّذ (R)", "ok" if not nr else "warn",
        "" if not nr else "خطوات بلا منفّذ: " + "، ".join(str(i + 1) for i in nr))

    # المدد
    nd = [i for i, s in enumerate(state["steps"]) if not s["d"].strip()]
    p = pending("dur")
    add("الخطوات", "لكل خطوة مدة زمنية", "ok" if not nd else ("no" if p else "warn"),
        "" if not nd else "خطوات بلا مدة: " + "، ".join(str(i + 1) for i in nd), p[0] if p else None)
    p = pending("name")
    add("الخطوات", "أسماء الخطوات محددة وتصف فعلًا", "ok" if not p else "no",
        "" if not p else f"{len(p)} اسم يحتاج توضيحًا", p[0] if p else None)

    # التعاريف
    p = pending("def")
    add("التعاريف", "المصطلحات الفنية معرّفة", "ok" if not p else "no",
        "" if not p else "مصطلحات بلا تعريف: " + "، ".join(recs[i]["term"] for i in p), p[0] if p else None)

    # ملاحظات عامة
    p = pending("note")
    add("عام", "الملاحظات العامة", "ok" if not p else "warn",
        "" if not p else f"{len(p)} ملاحظة عامة تنتظر قرارك", p[0] if p else None)

    # يدوية
    for t in ("الإملاء والنحو", "خط Janna LT في المتن", "المسميات الوظيفية مطابقة للهيكل", "تنسيق الجداول والترويسة"):
        add("يدوي (المختص)", t, "man", "يتحقق منه مختص التميز")

    ok = sum(1 for i in items if i["s"] == "ok")
    wv = sum(1 for i in items if i["s"] in ("warn", "man"))
    auto = [i for i in items if i["s"] != "man"]
    total = len(items)
    blocking = [i for i in items if i["s"] == "no"]
    return {
        "items": items,
        "ok": ok, "no": len(blocking), "warn": sum(1 for i in items if i["s"] == "warn"),
        "man": sum(1 for i in items if i["s"] == "man"), "total": total,
        "pct": round(100 * (ok + wv) / total) if total else 0,
        "auto_pct": round(100 * sum(1 for i in auto if i["s"] == "ok") / len(auto)) if auto else 0,
        "can_submit": not blocking,
    }
