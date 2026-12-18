"""مزوّد Gemini. للانتقال إلى HUMAIN Chat أضف مزوّدًا جديدًا بنفس الدالة analyze."""
from ..services.analysis import SYSTEM_PROMPT, Analysis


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
