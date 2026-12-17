"""خادم عرض وثّق: يقدّم النموذج الأولي ويحلل الدليل المرفوع بنموذج لغوي."""
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

from extract import docx_images, docx_text  # noqa: E402
from llm import make_provider  # noqa: E402
from schema import normalize  # noqa: E402

MAX_BYTES = 15 * 1024 * 1024
app = FastAPI(title="Wathiq demo API")
provider = make_provider()


def fail(msg: str, code: int = 400):
    return JSONResponse({"ok": False, "error": msg}, status_code=code)


@app.get("/api/health")
def health():
    if provider is None:
        return {"ok": False, "error": "لم يُضبط GEMINI_API_KEY"}
    return {"ok": True, "provider": provider.name, "model": provider.model}


@app.get("/api/models")
def models():
    if provider is None or not hasattr(provider, "list_models"):
        return fail("لا يوجد مزوّد", 503)
    try:
        return {"ok": True, "models": provider.list_models()}
    except Exception as e:  # noqa: BLE001
        return fail(explain(e), 502)


def explain(e: Exception) -> str:
    s = str(e)
    low = s.lower()
    if "api key" in low or "api_key" in low or "permission" in low or "401" in s or "403" in s:
        return "مفتاح Gemini غير صالح أو لا يملك صلاحية. تحقق منه في ملف .env"
    if "429" in s or "quota" in low or "resource_exhausted" in low:
        return "تجاوزت حصة Gemini الحالية. انتظر دقيقة ثم أعد المحاولة"
    if "404" in s or "not found" in low:
        return "اسم النموذج غير موجود. غيّر GEMINI_MODEL (افتح /api/models لترى المتاح)"
    if "timeout" in low or "deadline" in low:
        return "انتهت مهلة الاتصال بـGemini. أعد المحاولة"
    return "تعذّر التحليل: " + s[:200]


@app.post("/api/analyze")
def analyze(file: UploadFile = File(...), template: str = Form("")):
    if provider is None:
        return fail("الخادم يعمل بلا مفتاح Gemini. أضفه في .env ثم أعد التشغيل", 503)
    name = file.filename or "document"
    ext = Path(name).suffix.lower()
    if ext not in (".docx", ".pdf"):
        return fail("الصيغة غير مدعومة. ارفع ملف .docx أو .pdf")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        return fail("الملف أكبر من 15 ميغابايت")
    if not data:
        return fail("الملف فارغ")
    t0 = time.time()
    try:
        if ext == ".docx":
            text, images, pdf = docx_text(data), docx_images(data), None
            if not text.strip():
                return fail("لم أجد نصًا في الملف. تأكد أنه ليس صورة ممسوحة")
        else:
            text, images, pdf = "", [], data
        result = provider.analyze(name, text, images, pdf)
        out = normalize(result)
    except Exception as e:  # noqa: BLE001
        return fail(explain(e), 502)
    return {"ok": True, "data": out, "ms": int((time.time() - t0) * 1000), "model": provider.model,
            "images_seen": len(images)}


# النموذج الأولي (يوضع index.html داخل public)
app.mount("/", StaticFiles(directory=str(ROOT / "public"), html=True), name="public")
