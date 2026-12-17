"""طبقة النموذج اللغوي. اليوم Gemini للعرض، وغدًا HUMAIN Chat بإضافة مزوّد جديد بنفس الواجهة."""
import os
from typing import Protocol

from schema import SYSTEM_PROMPT, Analysis, Definition, Finding, Step


class LLMProvider(Protocol):
    name: str
    model: str

    def analyze(self, filename: str, text: str, images: list[tuple[bytes, str]], pdf: bytes | None) -> Analysis: ...


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, model: str):
        from google import genai
        from google.genai import types

        self._types = types
        self.model = model
        self.client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=120_000))

    def list_models(self) -> list[str]:
        out = []
        for m in self.client.models.list():
            acts = getattr(m, "supported_actions", None) or []
            if "generateContent" in acts:
                out.append((m.name or "").replace("models/", ""))
        return sorted(out)

    def analyze(self, filename, text, images, pdf):
        t = self._types
        parts = [t.Part.from_text(text=f"اسم الملف: {filename}\nراجع هذا الدليل الإجرائي وأعد النتيجة بالصيغة المطلوبة.")]
        if pdf:
            parts.append(t.Part.from_bytes(data=pdf, mime_type="application/pdf"))
        if text:
            parts.append(t.Part.from_text(text="نص الدليل:\n" + text))
        for data, mime in images:
            parts.append(t.Part.from_text(text="صورة مضمّنة في الدليل (قد تكون مخطط الإجراء):"))
            parts.append(t.Part.from_bytes(data=data, mime_type=mime))
        cfg = t.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=Analysis,
            temperature=0.2,
        )
        last = None
        for _ in range(2):  # محاولة ثانية إن عاد JSON غير صالح
            resp = self.client.models.generate_content(model=self.model, contents=parts, config=cfg)
            try:
                return Analysis.model_validate_json(resp.text)
            except Exception as e:  # noqa: BLE001
                last = e
        raise ValueError(f"استجابة النموذج غير صالحة: {last}")


class MockProvider:
    """للاختبار دون مفتاح (MOCK=1). يعيد تحليلًا ثابتًا."""

    name = "mock"
    model = "mock"

    def analyze(self, filename, text, images, pdf):
        roles = ["مقدم الطلب", "الموارد البشرية", "المدير المباشر", "مدير الإدارة"]
        return Analysis(
            title=f"إجراء من ملف {filename}",
            roles=roles,
            steps=[
                Step(name="تقديم طلب الإجازة", duration="يوم", raci=["R", "I", "C", "I"]),
                Step(name="مراجعة الرصيد", duration="", raci=["I", "R", "I", "A"]),
                Step(name="متابعة الطلب", duration="يومان", raci=["I", "R", "A", "A"]),
                Step(name="اعتماد الطلب", duration="يوم", raci=["I", "C", "R", "A"]),
                Step(name="إشعار الموظف", duration="ساعات", raci=["I", "R", "", "A"]),
            ],
            definitions=[Definition(term="الإجازة", definition="انقطاع مصرّح به عن العمل لمدة محددة.")],
            approval_gateway_step=4,
            findings=[
                Finding(kind="duration", severity="medium", step=2, problem="خطوة «مراجعة الرصيد» بلا مدة زمنية.", suggestion="يوم عمل", why="المدة عنصر أساسي في كل خطوة.", term=""),
                Finding(kind="name", severity="medium", step=3, problem="اسم «متابعة الطلب» غير محدد.", suggestion="التحقق من اكتمال بيانات الطلب", why="اسم الخطوة يجب أن يصف فعلًا محددًا.", term=""),
                Finding(kind="definition", severity="low", step=0, problem="مصطلح «الرصيد» مستخدم دون تعريف.", suggestion="عدد أيام الإجازة المتبقية للموظف.", why="كل مصطلح فني يعرَّف.", term="الرصيد"),
                Finding(kind="note", severity="low", step=0, problem="لا توجد مؤشرات أداء.", suggestion="أضف مؤشر زمن إنجاز الطلب.", why="نموذج الفحص يشترط KPIs.", term=""),
            ],
        )


def make_provider() -> LLMProvider | None:
    if os.getenv("MOCK") == "1":
        return MockProvider()
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    return GeminiProvider(key, os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))
