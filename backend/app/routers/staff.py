"""مسار إدارة التميز: الوارد، القرار، المكتبة، الأرشيف، الإشعارات."""
import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models as m
from ..db import get_db
from ..deps import current_user, require_staff
from ..services import pipeline as pl
from .work import p_json

router = APIRouter(prefix="/api", tags=["staff"])


def s_json(s: m.Submission) -> dict:
    ck = pl.check_of(s.version) if s.version.state else None
    return {"id": s.id, "procedure_id": s.procedure_id, "version_id": s.version_id, "title": s.procedure.title,
            "owner": s.submitter.name, "dept": s.submitter.dept, "status": s.status, "include_vsdx": s.include_vsdx,
            "submitted_at": s.submitted_at.isoformat(), "decided_at": s.decided_at.isoformat() if s.decided_at else None,
            "pct": ck["pct"] if ck else 0, "file_name": s.version.file_name}


@router.get("/inbox")
def inbox(u: m.User = Depends(require_staff), db: Session = Depends(get_db)):
    q = db.query(m.Submission)
    if u.role == "manager":
        q = q.filter(m.Submission.status.in_(("pending", "recommended")))
    else:
        q = q.filter(m.Submission.status == "pending")
    return [s_json(s) for s in q.order_by(m.Submission.submitted_at).all()]


def _sub(db, sid, u) -> m.Submission:
    s = db.get(m.Submission, sid)
    if not s:
        raise HTTPException(404, "الطلب غير موجود")
    if u.role not in ("specialist", "manager") and s.submitted_by != u.id:
        raise HTTPException(403, "غير مسموح")
    return s


@router.get("/submissions/{sid}")
def detail(sid: int, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    s = _sub(db, sid, u)
    events = db.query(m.Event).filter(m.Event.version_id == s.version_id).order_by(m.Event.at, m.Event.id).all()
    return s_json(s) | {
        "notes": [{"id": n.id, "kind": n.kind, "text": n.text, "by": n.user.name, "role": n.user.role, "at": n.at.isoformat()} for n in s.notes],
        "version": pl.view(s.version),
        "events": [{"text": e.text, "at": e.at.isoformat()} for e in events],
        "can_decide": u.role in ("specialist", "manager") and s.status in ("pending", "recommended"),
    }


class DecideIn(BaseModel):
    action: str  # return | recommend | approve
    note: str = ""


@router.post("/submissions/{sid}/decide")
def decide(sid: int, b: DecideIn, u: m.User = Depends(require_staff), db: Session = Depends(get_db)):
    from datetime import datetime, timezone
    s = _sub(db, sid, u)
    if s.status not in ("pending", "recommended"):
        raise HTTPException(409, "تم البتّ في هذا الطلب مسبقًا")
    note = b.note.strip()
    p = s.procedure
    title = p.title
    if b.action == "return":
        if len(note) < 3:
            raise HTTPException(400, "اكتب سبب الإعادة للسفير")
        s.status, p.status = "returned", "returned"
        pl.notify(db, s.submitted_by, f"أُعيد «{title}» إليك للتعديل: {note}", f"/assistant/{s.version_id}")
    elif b.action == "recommend":
        if u.role != "specialist":
            raise HTTPException(403, "التوصية من اختصاص مختص التميز")
        if s.status != "pending":
            raise HTTPException(409, "الطلب موصى به مسبقًا")
        s.status, p.status = "recommended", "recommended"
        pl.notify_role(db, ("manager",), f"توصية بالاعتماد: «{title}»", f"/inbox/{s.id}")
        pl.notify(db, s.submitted_by, f"أوصى المختص باعتماد «{title}» وهو الآن عند المدير", "/procedures")
    elif b.action == "approve":
        if u.role != "manager":
            raise HTTPException(403, "الاعتماد النهائي لمدير الإدارة فقط")
        s.status, p.status = "approved", "approved"
        pl.notify(db, s.submitted_by, f"اعتُمد دليلك «{title}»", "/library")
    else:
        raise HTTPException(400, "إجراء غير معروف")
    s.decided_at, s.decided_by = datetime.now(timezone.utc), u.id
    db.add(m.Note(submission_id=s.id, user_id=u.id, kind=b.action, text=note))
    pl.add_event(db, s.version_id, u.id, b.action, {"return": "أُعيد للسفير", "recommend": "أُوصي بالاعتماد", "approve": "اعتُمد"}[b.action] + (f": {note}" if note else ""))
    db.commit()
    return s_json(s)


@router.get("/library")
def library(u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(m.Procedure).filter(m.Procedure.status == "approved").order_by(m.Procedure.updated_at.desc()).all()
    return [p_json(p) for p in rows]


@router.get("/archive")
def archive(u: m.User = Depends(require_staff), db: Session = Depends(get_db)):
    rows = db.query(m.Submission).order_by(m.Submission.submitted_at.desc()).all()
    return [s_json(s) for s in rows]


STATUS_AR = {"pending": "بانتظار المراجعة", "returned": "أُعيد للسفير", "recommended": "موصى به", "approved": "معتمد"}


@router.get("/archive.csv")
def archive_csv(u: m.User = Depends(require_staff), db: Session = Depends(get_db)):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["الإجراء", "السفير", "الإدارة", "الحالة", "الجاهزية %", "تاريخ الإرسال", "تاريخ القرار"])
    for s in db.query(m.Submission).order_by(m.Submission.submitted_at.desc()).all():
        j = s_json(s)
        w.writerow([j["title"], j["owner"], j["dept"], STATUS_AR[j["status"]], j["pct"], j["submitted_at"][:16], (j["decided_at"] or "")[:16]])
    return Response("\ufeff" + out.getvalue(), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": "attachment; filename*=UTF-8''archive.csv"})


@router.get("/notifications")
def notifications(u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(m.Notification).filter(m.Notification.user_id == u.id).order_by(m.Notification.id.desc()).limit(40).all()
    return [{"id": n.id, "text": n.text, "link": n.link, "read": n.read, "at": n.at.isoformat()} for n in rows]


@router.post("/notifications/read")
def read_all(u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(m.Notification).filter(m.Notification.user_id == u.id, m.Notification.read.is_(False)).update({"read": True})
    db.commit()
    return {"ok": True}
