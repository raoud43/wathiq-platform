"""مخطط الاستجابة المطلوب من النموذج، والتحقق منه وتحويله لصيغة النموذج الأولي."""
from typing import Literal

from pydantic import BaseModel, Field


class Step(BaseModel):
    name: str = Field(description="اسم الخطوة كما ورد في الدليل (فعل + مفعول)")
    duration: str = Field(description="المدة كما وردت (مثل: يومان). نص فارغ إن لم تُذكر")
    raci: list[str] = Field(description="رمز لكل دور بنفس ترتيب roles، من: R أو A أو C أو I أو نص فارغ")


class Definition(BaseModel):
    term: str
    definition: str


class Finding(BaseModel):
    kind: Literal["raci", "duration", "name", "definition", "note"]
    severity: Literal["high", "medium", "low"]
    step: int = Field(description="رقم الخطوة يبدأ من 1، أو 0 إن لم ترتبط بخطوة")
    problem: str = Field(description="وصف الملاحظة في جملة عربية قصيرة")
    suggestion: str = Field(description="النص المقترح: اسم الدور (raci) أو المدة أو الاسم الجديد أو التعريف أو توصية")
    why: str = Field(description="سبب الملاحظة وفق قواعد نموذج فحص الدليل")
    term: str = Field(description="المصطلح عند kind=definition، وإلا نص فارغ")


class Analysis(BaseModel):
    title: str = Field(description="اسم الإجراء")
    roles: list[str] = Field(description="الأدوار/الجهات المنفذة، من 2 إلى 6")
    steps: list[Step] = Field(description="خطوات الإجراء بالترتيب، حتى 12 خطوة")
    definitions: list[Definition]
    approval_gateway_step: int = Field(description="رقم الخطوة (من 1) التي يتبعها قرار موافقة/رفض فيعود المسار لما قبلها، أو 0 إن لم يوجد")
    findings: list[Finding]


SYSTEM_PROMPT = """أنت «المراجع الذكي» في منصة وثّق التابعة لإدارة التميز المؤسسي. تراجع الأدلة الإجرائية وفق نموذج فحص الدليل الإجرائي.
اقرأ الدليل المرفق (نصًا وصورًا إن وجدت) واستخرج ما يلي دون اختلاق أي معلومة غير موجودة فيه:
1) title: اسم الإجراء.
2) roles: الأدوار أو الجهات المنفذة للخطوات (2 إلى 6) بأسمائها كما وردت في الدليل.
3) steps: خطوات الإجراء بالترتيب، وفي كل خطوة اسمها ومدتها (فارغة إن لم تُذكر) ومصفوفة raci بطول roles تحمل R أو A أو C أو I أو نصًا فارغًا. إن لم يكن في الدليل جدول RACI فاستنتجه بحذر من النص.
4) definitions: التعاريف الموجودة في الدليل فقط.
5) approval_gateway_step: إن وُجدت خطوة موافقة أو اعتماد قد ترفض فتعود المسار لخطوة سابقة فاذكر رقمها، وإلا 0.
6) findings: الملاحظات التي يجب على السفير معالجتها (من 3 إلى 8) وفق هذه القواعد:
   - لكل خطوة مساءَل واحد فقط (A). إن وُجد أكثر أو لا يوجد فاكتب kind=raci واقتراحك اسم الدور الذي يجب أن يكون A تمامًا كما هو في roles.
   - لكل خطوة مدة زمنية. إن غابت فاكتب kind=duration واقتراحًا واقعيًا مثل «يومان».
   - اسم الخطوة يصف فعلًا محددًا ومخرجًا. إن كان غامضًا فاكتب kind=name واقتراح اسم أوضح.
   - كل مصطلح فني مستخدم يجب تعريفه. إن غاب فاكتب kind=definition مع term واقتراح التعريف.
   - أي ملاحظة أخرى (مقدمة أو هدف أو مؤشرات أداء ناقصة، تناقض بين الجدول والنص، مخطط غير مطابق) اكتبها kind=note مع توصية.
   اكتب الملاحظات بالعربية الفصحى المختصرة، وقدّم الأهم أولًا، وحدد severity: high للحوكمة (RACI)، medium للمدد والأسماء، low للباقي.
إن كان الملف لا يشبه دليلًا إجرائيًا فأعد steps فارغة وملاحظة note واحدة تشرح ذلك."""

LETTERS = {"R", "A", "C", "I"}
LABEL = {
    "high": ("تنبيه حوكمة", "var(--red)"),
    "medium": ("توصية", "var(--orange)"),
    "low": ("تحتاج مراجعة", "var(--gold)"),
}


def _clean(s: str, n: int = 200) -> str:
    return " ".join((s or "").split())[:n]


def normalize(a: Analysis) -> dict:
    """يحوّل مخرجات النموذج إلى الصيغة التي تتوقعها واجهة وثّق، مع إصلاح أي خلل شكلي."""
    roles = [_clean(r, 40) for r in a.roles if _clean(r, 40)][:6]
    if len(roles) < 2:
        roles = (roles + ["الجهة المنفذة", "جهة المراجعة"])[:2]
    steps = []
    for s in a.steps[:12]:
        r = [(x or "").strip().upper() for x in s.raci][: len(roles)]
        r = [x if x in LETTERS else "" for x in r] + [""] * (len(roles) - len(r))
        steps.append({"n": _clean(s.name, 80) or "خطوة بلا اسم", "d": _clean(s.duration, 40), "r": r})
    defs = [[_clean(d.term, 60), _clean(d.definition, 300)] for d in a.definitions if d.term.strip()][:10]
    gw = a.approval_gateway_step - 1 if a.approval_gateway_step else -1
    if gw < 1 or gw >= len(steps) - 1:
        gw = -1  # البوابة تحتاج خطوة سابقة لتعود إليها وخطوة لاحقة تتبعها

    recs, seen = [], set()

    def add(kind, si, k, c, t, v, why, term=""):
        key = (kind, si, term)
        if key in seen:
            return
        seen.add(key)
        if kind == "definition":
            loc, ll = "defs", "قسم التعريفات"
        elif si is not None:
            loc, ll = si, f"خطوة {si + 1} · {steps[si]['n']}"
        else:
            loc, ll = "defs", "ملاحظة عامة"
        recs.append({"kind": kind, "si": si if si is not None else 0, "k": k, "c": c, "t": t,
                     "v": v, "why": why, "loc": loc, "ll": ll, "term": term, "s": 0})

    for f in a.findings[:10]:
        k, c = LABEL[f.severity]
        si = f.step - 1 if 1 <= f.step <= len(steps) else None
        kind = {"duration": "dur", "definition": "def"}.get(f.kind, f.kind)
        sug = _clean(f.suggestion, 300)
        if kind == "raci":
            if si is None or sug not in roles:
                kind = "note"  # لا يمكن تطبيقه آليًا
            else:
                pass
        if kind in ("dur", "name") and si is None:
            kind = "note"
        if kind == "def":
            k, c = "تغذية السفير", "var(--purple)"
            if not _clean(f.term, 60):
                kind = "note"
        if kind == "note":
            si = si if si is not None else None
        add(kind, si, k, c, _clean(f.problem, 220), sug, _clean(f.why, 400), _clean(f.term, 60) if kind == "def" else "")

    # شبكة أمان حتمية: لا نترك خطوة بمساءَل غير واحد دون ملاحظة
    for i, s in enumerate(steps):
        n_a = s["r"].count("A")
        if n_a != 1 and not any(r["kind"] == "raci" and r["si"] == i for r in recs):
            pick = s["r"].index("A") if n_a > 1 else (s["r"].index("R") if "R" in s["r"] else 0)
            add("raci", i, "تنبيه حوكمة", "var(--red)",
                f"خطوة «{s['n']}» فيها {'مساءَلان (A) أو أكثر' if n_a > 1 else 'لا مساءَل (A)'}. يجب أن يكون واحدًا.",
                roles[pick], "قاعدة الحوكمة: لكل خطوة مساءَل (A) واحد فقط.")
    recs = recs[:10]
    return {"title": _clean(a.title, 80) or "الإجراء", "roles": roles, "steps": steps, "defs": defs, "gw": gw, "recs": recs}
