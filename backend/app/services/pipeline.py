"""خط المعالجة: استخراج الملف، التحليل الذكي، بناء الحالة، وتوليد الملفات عند الطلب."""
import logging

from sqlalchemy.orm import Session

from .. import models as m
from ..db import SessionLocal
from ..llm import get_provider
from . import checklist, diagram, docx_engine, extract, report, state as S
from .analysis import normalize

log = logging.getLogger("wathiq.pipeline")


def add_event(db: Session, ver_id: int, user_id: int | None, kind: str, text: str):
    db.add(m.Event(version_id=ver_id, user_id=user_id, kind=kind, text=text))


def run_analysis(version_id: int) -> None:
    """يعمل في الخلفية بعد الرفع."""
    db = SessionLocal()
    try:
        ver = db.get(m.Version, version_id)
        proc = ver.procedure
        try:
            prov = get_provider()
            if prov is None:
                raise RuntimeError("المراجع الذكي غير مفعّل: لم يُضبط مفتاح GEMINI_API_KEY في الخادم.")
            data = ver.original
            text = extract.docx_text(data)
            if len(text.strip()) < 40:
                raise RuntimeError("لم أجد نصًا كافيًا في الملف. تأكد أنه دليل إجرائي بصيغة Word.")
            images = extract.docx_images(data)
            norm = normalize(prov.analyze(ver.file_name, text, images, None))
            if not norm["steps"]:
                raise RuntimeError("لم يستخرج المراجع خطوات من الملف. راجع أنه دليل إجراء.")
            ver.analysis = S.original_of(norm) | {"recs": [dict(r) for r in norm["recs"]]}
            ver.state = S.new_state(norm)
            ver.sections = extract.detect_sections(text)
            ver.ai_model = f"{prov.name}:{prov.model}"
            ver.status = "ready"
            proc.status = "reviewing"
            if norm["title"] and norm["title"] != "الإجراء":
                proc.title = norm["title"]
            add_event(db, ver.id, None, "analysis", f"حلّل المراجع الذكي الدليل ووجد {len(norm['recs'])} ملاحظة")
            notify(db, proc.owner_id, f"اكتمل تحليل «{proc.title}» وهو جاهز لمراجعتك", f"/assistant/{ver.id}")
        except Exception as e:  # noqa: BLE001
            log.exception("analysis failed")
            ver.status, ver.error = "failed", str(e)[:500]
            proc.status = "failed"
            add_event(db, ver.id, None, "error", f"تعذّر التحليل: {ver.error}")
        db.commit()
    finally:
        db.close()


def notify(db: Session, user_id: int, text: str, link: str = ""):
    db.add(m.Notification(user_id=user_id, text=text, link=link))


def notify_role(db: Session, roles: tuple[str, ...], text: str, link: str = ""):
    for u in db.query(m.User).filter(m.User.role.in_(roles), m.User.active.is_(True)).all():
        notify(db, u.id, text, link)


def orig_of(ver: m.Version) -> dict:
    return {k: ver.analysis[k] for k in ("title", "roles", "steps", "defs", "gw")}


def check_of(ver: m.Version) -> dict:
    return checklist.run_checklist(ver.state, ver.analysis, ver.sections or [])


def view(ver: m.Version) -> dict:
    out = {"id": ver.id, "procedure_id": ver.procedure_id, "title": ver.procedure.title, "status": ver.status,
           "error": ver.error, "file_name": ver.file_name, "n": ver.n, "proc_status": ver.procedure.status,
           "ai_model": ver.ai_model}
    if ver.status == "ready" and ver.state:
        st = ver.state
        out |= {"state": {k: st[k] for k in ("title", "roles", "steps", "defs", "gw", "recs")},
                "orig": orig_of(ver), "check": check_of(ver),
                "svg": diagram.to_svg(diagram.build(st)), "svg_orig": diagram.to_svg(diagram.build(orig_of(ver))),
                "editable": ver.procedure.status in ("reviewing", "ready", "returned")}
    return out


def make_docx(ver: m.Version, marked: bool) -> tuple[bytes, list[str]]:
    png = diagram.to_png(diagram.build(ver.state))
    return docx_engine.build_docx(ver.original, orig_of(ver), ver.state, png, marked)


def make_report(db: Session, ver: m.Version, org: str) -> bytes:
    events = db.query(m.Event).filter(m.Event.version_id == ver.id).order_by(m.Event.at, m.Event.id).all()
    return report.build_report(proc=ver.procedure, ver=ver, submitter=ver.author, orig=orig_of(ver), state=ver.state,
                               check=check_of(ver), events=events, org=org)
