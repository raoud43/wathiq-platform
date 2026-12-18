import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import models as m
from .config import settings
from .db import SessionLocal, init_db
from .llm import get_provider
from .routers import auth, staff, work
from .security import hash_pw

log = logging.getLogger("wathiq")
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def seed_admin():
    """أول مدير من متغيرات البيئة، دون أي بيانات تجريبية."""
    if not (settings.admin_email and settings.admin_password):
        return
    db = SessionLocal()
    try:
        if not db.query(m.User).filter(m.User.role == "manager").first():
            db.add(m.User(name=settings.admin_name, email=settings.admin_email.strip().lower(),
                          pw_hash=hash_pw(settings.admin_password), role="manager", dept="إدارة التميز المؤسسي"))
            db.commit()
            log.info("تم إنشاء حساب المدير الأول")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_admin()
    yield


app = FastAPI(title="Wathiq", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(work.router)
app.include_router(staff.router)


@app.get("/api/health")
def health():
    prov = get_provider()
    return {"ok": True, "llm": prov.name if prov else None}


@app.exception_handler(Exception)
async def boom(request, exc):
    log.exception("unhandled")
    return JSONResponse({"detail": "حدث خطأ غير متوقع في الخادم"}, status_code=500)


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        f = (DIST / path).resolve()
        if path and f.is_file() and DIST in f.parents:
            return FileResponse(f)
        return FileResponse(DIST / "index.html")
