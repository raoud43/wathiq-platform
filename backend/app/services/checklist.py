"""نموذج فحص الدليل الإجرائي بترقيمه الرسمي: بنود تُفحص آليًا وبنود يبقى حكمها للمختص."""


def run_checklist(state: dict, analysis: dict, sections: list[dict]) -> dict:
    recs = state["recs"]
    found = {s["key"]: s["found"] for s in sections or []}
    have = bool(sections)

    def kst(kind):
        l = [r for r in recs if r["kind"] == kind]
        if not l or all(r["s"] == 1 for r in l):
            return "ok"
        return "wv" if all(r["s"] for r in l) else "no"

    def kdet(kind, ok_t, no_t):
        l = [r for r in recs if r["kind"] == kind]
        p = [r for r in l if not r["s"]]
        w = next((r for r in l if r["s"] == 2), None)
        if not l:
            return ok_t
        if p:
            return f"{no_t} ({len(p)})"
        return "السبب: " + (w.get("sr") or "") if w else ok_t

    def sec(key, label, blocking):
        if not have:
            return "ok", "لم يُفحص"
        if found.get(key):
            return "ok", "موجود"
        return ("no" if blocking else "wv"), f"لم يُعثر على قسم «{label}» في الدليل"

    all_a = all(s["r"].count("A") == 1 for s in state["steps"])
    bad_a = [str(i + 1) for i, s in enumerate(state["steps"]) if s["r"].count("A") != 1]
    raci_s = "ok" if all_a else ("wv" if kst("raci") == "wv" else "no")
    names_ok = kst("dur") == "ok" and kst("name") == "ok"
    miss = [r for r in recs if r["kind"] in ("dur", "name") and not r["s"]]
    steps_s = "ok" if names_ok else ("wv" if not miss else "no")

    items = []

    def H(i, t): items.append({"id": i, "t": t, "head": True})

    def I(i, t, s, d=""): items.append({"id": i, "t": t, "s": s, "d": d})

    H("1", "تدقيق وتنسيق المحتوى")
    I("1.1", "الخط Janna LT وحجم 11", "man", "يتأكد منه المختص من الملف")
    I("1.2", "التدقيق الإملائي (التاء المربوطة، التنوين، همزة الوصل والقطع)", "man", "يتأكد منه المختص")
    I("1.3", "صحة المسميات الوظيفية وأسماء الإدارات وفق الهيكل المعتمد", "man", "يحتاج مطابقة بالهيكل المعتمد")
    s, d = sec("versions", "سجل الإصدار", False)
    I("2", "سجل الإصدار", s, d)
    I("3.1", "إضافة أصحاب المصلحة في جدول المراجعة", "man", "يتأكد منه المختص")
    I("3.2", "مراجع واحد على الأقل من الإدارة المالكة", "man", "يتأكد منه المختص")
    s, d = sec("intro", "المقدمة", True); I("4", "المقدمة", s, d)
    s, d = sec("goal", "الهدف", True); I("5", "الهدف", s, d)
    ds, dd = sec("defs", "التعاريف", True)
    if ds == "ok":
        ds, dd = kst("def"), kdet("def", "التعاريف مكتملة", "مصطلحات بلا تعريف")
    I("6", "التعاريف والمصطلحات", ds, dd)
    s, d = sec("card", "بطاقة الإجراء", False); I("7", "بطاقة الإجراء", s, d)
    I("7.1", "ربط الإجراء بالسابق واللاحق", "man", "يتأكد منه المختص")
    s, d = sec("forms", "النماذج", False); I("8.1", "القالب المعتمد للنماذج المستخدمة", s, d)
    s, d = sec("kpi", "مؤشرات الأداء", False); I("9", "مؤشرات الأداء (KPIs)", s, d)
    rs, rd = sec("raci", "مصفوفة الصلاحيات", True)
    if rs == "ok":
        rs, rd = raci_s, ("مساءَل واحد لكل خطوة" if all_a else "خطوات فيها أكثر من مساءَل أو بلا مساءَل: " + "، ".join(bad_a))
    I("10.1", "مسؤولية التنفيذ مطابقة لجدول الخطوات ومساءَل واحد لكل خطوة", rs, rd)
    I("11.1", "توضيح طريقة التواصل وتسليم المهام", "man", "يتأكد منه المختص")
    I("11.2", "الاعتمادات والموافقات ضمن الخطوات", "man", "يتأكد منه المختص")
    I("11.3", "دور الإدارات المشاركة في الخطوات", "man", "يتأكد منه المختص")
    ss, sd = sec("steps", "خطوات الإجراء", True)
    if ss == "ok":
        ss, sd = steps_s, ("أسماء الخطوات ومددها مكتملة" if names_ok else "خطوة بلا مدة أو باسم غير محدد")
    I("11.4", "الخطوات سهلة وواضحة ومحددة (أسماء ومدد)", ss, sd)
    I("12.1", "مخطط الإجراء وفق المنهجية المعتمدة", "ok", "يولّده وثّق ويُدرج في الملف المحدّث")
    if any(r["kind"] == "note" for r in recs):
        I("13", "ملاحظات إضافية من المراجع الذكي", kst("note"), kdet("note", "تم الاطلاع", "ملاحظات لم يُبتّ فيها"))

    rows = [i for i in items if not i.get("head")]
    ok = sum(1 for i in rows if i["s"] == "ok")
    wv = sum(1 for i in rows if i["s"] in ("wv", "man"))
    no = sum(1 for i in rows if i["s"] == "no")
    return {"items": items, "ok": ok, "no": no, "wv": sum(1 for i in rows if i["s"] == "wv"),
            "man": sum(1 for i in rows if i["s"] == "man"), "total": len(rows),
            "pct": round(100 * (ok + wv) / len(rows)) if rows else 0, "can_submit": no == 0}
