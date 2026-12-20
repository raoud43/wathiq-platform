"""مسار السفير: رفع الدليل، المراجعة، التنزيل، والإرسال لإدارة التميز."""
import io
import re
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models as m
from ..config import settings
from ..db import get_db
from ..deps import STAFF, current_user
from ..services import diagram, pipeline as pl, state as S

router = APIRouter(prefix="/api", tags=["work"])


def get_ver(db: Session, vid: int, u: m.User, write=False) -> m.Version:
    ver = db.get(m.Version, vid)
    if not ver:
        raise HTTPException(404, "الإصدار غير موجود")
    own = ver.procedure.owner_id == u.id
    if write and not own:
        raise HTTPException(403, "هذا الدليل لسفير آخر")
    if not own and u.role not in STAFF and ver.procedure.status != "approved":
        raise HTTPException(403, "لا تملك صلاحية هذا الدليل")
    return ver


def editable(ver: m.Version):
    if ver.status != "ready":
        raise HTTPException(409, "التحليل لم يكتمل بعد")
    if ver.procedure.status not in ("reviewing", "ready", "returned"):
        raise HTTPException(409, "الدليل مرسل للإدارة ولا يمكن تعديله الآن")


def _pct(v):
    if not v or v.status != "ready" or not v.state:
        return 0
    try:
        return pl.check_of(v)["pct"]
    except Exception:  # noqa: BLE001
        return 0


def p_json(p: m.Procedure) -> dict:
    v = p.versions[-1] if p.versions else None
    return {"pct": _pct(v), "vn": v.n if v else 1, "ready": bool(v and v.status == "ready"), "id": p.id, "title": p.title, "status": p.status, "dept": p.dept, "owner": p.owner.name,
            "version_id": v.id if v else None, "file_name": v.file_name if v else "", "updated_at": p.updated_at.isoformat(),
            "created_at": p.created_at.isoformat(), "error": v.error if v and v.status == "failed" else ""}


@router.get("/procedures")
def my_procedures(u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(m.Procedure).filter(m.Procedure.owner_id == u.id).order_by(m.Procedure.updated_at.desc()).all()
    return [p_json(p) for p in rows]


@router.post("/procedures")
async def upload(bg: BackgroundTasks, file: UploadFile = File(...), u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    if u.role != "ambassador" and u.role not in STAFF:
        raise HTTPException(403, "غير مسموح")
    name = (file.filename or "دليل.docx").strip()
    if not name.lower().endswith(".docx"):
        raise HTTPException(400, "الصيغة المدعومة حاليًا Word (.docx) فقط")
    data = await file.read()
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"الحد الأقصى للملف {settings.max_upload_mb} ميجابايت")
    if not data.startswith(b"PK"):
        raise HTTPException(400, "الملف تالف أو ليس Word حقيقيًا")
    title = re.sub(r"\.docx$", "", name, flags=re.I)[:150]
    p = m.Procedure(owner_id=u.id, title=title, dept=u.dept, status="analyzing")
    db.add(p)
    db.flush()
    v = m.Version(procedure_id=p.id, n=1, author_id=u.id, file_name=name[:250], file_kind="docx", original=data, status="analyzing")
    db.add(v)
    db.flush()
    pl.add_event(db, v.id, u.id, "upload", f"رُفع الملف «{name}»")
    db.commit()
    bg.add_task(pl.run_analysis, v.id)
    return {"procedure_id": p.id, "version_id": v.id}


@router.get("/versions/{vid}")
def version(vid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return pl.view(get_ver(db, vid, u))


@router.post("/versions/{vid}/retry")
def retry(vid: int, bg: BackgroundTasks, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u, write=True)
    if ver.status != "failed":
        raise HTTPException(409, "لا حاجة لإعادة المحاولة")
    ver.status, ver.error = "analyzing", ""
    ver.procedure.status = "analyzing"
    db.commit()
    bg.add_task(pl.run_analysis, ver.id)
    return {"ok": True}


def _save(db, ver, u, kind, text):
    ver.state = dict(ver.state)  # ليكتشف SQLAlchemy تغيّر JSON
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(ver, "state")
    ver.procedure.status = "reviewing" if ver.procedure.status in ("ready", "returned", "reviewing") else ver.procedure.status
    pl.add_event(db, ver.id, u.id, kind, text)
    db.commit()
    return pl.view(ver)


class SkipIn(BaseModel):
    reason: str = ""
    value: str = ""


class RaciIn(BaseModel):
    si: int
    ri: int
    val: str


@router.post("/versions/{vid}/recs/{i}/{action}")
def rec_action(vid: int, i: int, action: str, body: SkipIn | None = None, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u, write=True)
    editable(ver)
    try:
        if action == "accept":
            if body and body.value.strip():
                S.edit_value(ver.state, i, body.value.strip())
            text = S.apply_rec(ver.state, i)
        elif action == "undo":
            text = S.undo_rec(ver.state, i)
        elif action == "skip":
            text = S.skip_rec(ver.state, i, body.reason if body else "")
        else:
            raise HTTPException(404, "إجراء غير معروف")
    except S.StateError as e:
        raise HTTPException(400, str(e))
    return _save(db, ver, u, action, text)


@router.patch("/versions/{vid}/raci")
def raci(vid: int, b: RaciIn, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u, write=True)
    editable(ver)
    try:
        text = S.set_raci(ver.state, b.si, b.ri, b.val)
    except S.StateError as e:
        raise HTTPException(400, str(e))
    return _save(db, ver, u, "raci", text)


def _file(data: bytes, name: str, mime: str, inline=False):
    disp = "inline" if inline else "attachment"
    return Response(data, media_type=mime, headers={"Content-Disposition": f"{disp}; filename*=UTF-8''{quote(name)}"})


DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _need_ready(ver):
    if ver.status != "ready":
        raise HTTPException(409, "التحليل لم يكتمل")


@router.get("/versions/{vid}/doc.docx")
def doc(vid: int, marked: int = 0, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u)
    _need_ready(ver)
    if marked and u.role not in STAFF and ver.procedure.owner_id != u.id:
        raise HTTPException(403, "النسخة المتتبعة لفريق التميز")
    data, _ = pl.make_docx(ver, bool(marked))
    return _file(data, f"{ver.procedure.title} - {'مع التتبع' if marked else 'المحدّث'}.docx", DOCX)


@router.get("/versions/{vid}/original.docx")
def original(vid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u)
    if ver.procedure.owner_id != u.id and u.role not in STAFF:
        raise HTTPException(403, "غير مسموح")
    return _file(ver.original, ver.file_name, DOCX)


@router.get("/versions/{vid}/report.pdf")
def rep(vid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u)
    _need_ready(ver)
    if ver.procedure.owner_id != u.id and u.role not in STAFF:
        raise HTTPException(403, "التقرير لصاحب الدليل وفريق التميز")
    return _file(pl.make_report(db, ver, settings.org_name), f"تقرير جاهزية - {ver.procedure.title}.pdf", "application/pdf")


@router.get("/versions/{vid}/diagram.svg")
def svg(vid: int, which: str = "current", u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u)
    _need_ready(ver)
    st = pl.orig_of(ver) if which == "original" else ver.state
    return Response(diagram.to_svg(diagram.build(st)), media_type="image/svg+xml")


@router.get("/versions/{vid}/diagram.png")
def png(vid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u)
    _need_ready(ver)
    return _file(diagram.to_png(diagram.build(ver.state)), f"مخطط - {ver.procedure.title}.png", "image/png")


@router.get("/versions/{vid}/diagram.vsdx")
def vsdx(vid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    from ..services.vsdx import build_vsdx
    ver = get_ver(db, vid, u)
    _need_ready(ver)
    st = ver.state
    return _file(build_vsdx(ver.procedure.title, st["roles"], st["steps"], st.get("gw", -1)), f"مخطط - {ver.procedure.title}.vsdx",
                 "application/vnd.ms-visio.drawing")


class SubmitIn(BaseModel):
    attach_vsdx: bool = False


@router.post("/versions/{vid}/submit")
def submit(vid: int, b: SubmitIn, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    ver = get_ver(db, vid, u, write=True)
    editable(ver)
    ck = pl.check_of(ver)
    if not ck["can_submit"]:
        raise HTTPException(409, "لا يمكن الإرسال: " + "؛ ".join(i["t"] for i in ck["items"] if i.get("s") == "no"))
    from datetime import datetime, timezone
    sub = m.Submission(procedure_id=ver.procedure_id, version_id=ver.id, submitted_by=u.id, include_vsdx=b.attach_vsdx)
    db.add(sub)
    ver.submitted_at = datetime.now(timezone.utc)
    ver.procedure.status = "submitted"
    pl.add_event(db, ver.id, u.id, "submit", f"أُرسل الدليل إلى إدارة التميز (جاهزية {ck['pct']}%)")
    db.flush()
    pl.notify_role(db, ("specialist", "manager"), f"دليل جديد للمراجعة: «{ver.procedure.title}» من {u.name}", f"/inbox/{sub.id}")
    pl.notify(db, u.id, f"وصل «{ver.procedure.title}» إلى إدارة التميز", "/procedures")
    db.commit()
    return {"submission_id": sub.id}


@router.delete("/procedures/{pid}")
def delete(pid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.get(m.Procedure, pid)
    if not p or p.owner_id != u.id:
        raise HTTPException(404, "غير موجود")
    if p.status not in ("failed", "reviewing", "analyzing", "returned"):
        raise HTTPException(409, "لا يمكن حذف دليل أُرسل للإدارة")
    for v in p.versions:
        db.query(m.Event).filter(m.Event.version_id == v.id).delete()
        db.delete(v)
    db.delete(p)
    db.commit()
    return {"ok": True}


@router.get("/activity")
def activity(u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    """سجل نشاط السفير: كل ما فعله على أدلته."""
    vids = [v.id for p in db.query(m.Procedure).filter(m.Procedure.owner_id == u.id).all() for v in p.versions]
    if not vids:
        return []
    rows = db.query(m.Event).filter(m.Event.version_id.in_(vids)).order_by(m.Event.at.desc(), m.Event.id.desc()).limit(200).all()
    vm = {v.id: v for p in db.query(m.Procedure).filter(m.Procedure.owner_id == u.id).all() for v in p.versions}
    return [{"id": e.id, "kind": e.kind, "text": e.text, "at": e.at.isoformat(), "title": vm[e.version_id].procedure.title,
             "version_id": e.version_id} for e in rows]
