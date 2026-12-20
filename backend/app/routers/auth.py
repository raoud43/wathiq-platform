import re
import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models as m
from ..db import get_db
from ..deps import current_user, require_manager
from ..security import check_pw, hash_pw, make_token

router = APIRouter(prefix="/api", tags=["auth"])
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def user_json(u: m.User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "dept": u.dept}


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str
    invite: str


class LoginIn(BaseModel):
    email: str
    password: str


@router.post("/auth/register")
def register(b: RegisterIn, db: Session = Depends(get_db)):
    email = b.email.strip().lower()
    if not EMAIL.match(email):
        raise HTTPException(400, "البريد الإلكتروني غير صحيح")
    if len(b.password) < 8:
        raise HTTPException(400, "كلمة المرور 8 أحرف على الأقل")
    if len(b.name.strip()) < 2:
        raise HTTPException(400, "الاسم مطلوب")
    inv = db.query(m.Invite).filter(m.Invite.code == b.invite.strip()).first()
    if not inv or not inv.active or inv.uses >= inv.max_uses:
        raise HTTPException(400, "رمز الدعوة غير صالح أو منتهٍ")
    if db.query(m.User).filter(m.User.email == email).first():
        raise HTTPException(400, "هذا البريد مسجّل مسبقًا")
    u = m.User(name=b.name.strip(), email=email, pw_hash=hash_pw(b.password), role=inv.role, dept=inv.dept)
    inv.uses += 1
    if inv.uses >= inv.max_uses:
        inv.active = False
    db.add(u)
    db.commit()
    return {"token": make_token(u.id, u.role), "user": user_json(u)}


@router.post("/auth/login")
def login(b: LoginIn, db: Session = Depends(get_db)):
    u = db.query(m.User).filter(m.User.email == b.email.strip().lower()).first()
    if not u or not u.active or not check_pw(b.password, u.pw_hash):
        raise HTTPException(401, "البريد أو كلمة المرور غير صحيحة")
    return {"token": make_token(u.id, u.role), "user": user_json(u)}


@router.get("/me")
def me(u: m.User = Depends(current_user)):
    return user_json(u)


class InviteIn(BaseModel):
    role: str
    dept: str = ""
    max_uses: int = 1


@router.get("/invites")
def invites(u: m.User = Depends(require_manager), db: Session = Depends(get_db)):
    rows = db.query(m.Invite).order_by(m.Invite.id.desc()).all()
    return [{"id": i.id, "code": i.code, "role": i.role, "dept": i.dept, "max_uses": i.max_uses, "uses": i.uses,
             "active": i.active and i.uses < i.max_uses, "at": i.created_at.isoformat()} for i in rows]


@router.post("/invites")
def new_invite(b: InviteIn, u: m.User = Depends(require_manager), db: Session = Depends(get_db)):
    if b.role not in ("ambassador", "specialist", "manager"):
        raise HTTPException(400, "الدور غير صحيح")
    inv = m.Invite(code=secrets.token_urlsafe(9), role=b.role, dept=b.dept.strip(), max_uses=max(1, min(b.max_uses, 100)), created_by=u.id)
    db.add(inv)
    db.commit()
    return {"id": inv.id, "code": inv.code}


@router.post("/invites/{iid}/disable")
def disable_invite(iid: int, u: m.User = Depends(require_manager), db: Session = Depends(get_db)):
    inv = db.get(m.Invite, iid)
    if not inv:
        raise HTTPException(404, "غير موجود")
    inv.active = False
    db.commit()
    return {"ok": True}


@router.get("/users")
def users(u: m.User = Depends(require_manager), db: Session = Depends(get_db)):
    return [user_json(x) | {"active": x.active} for x in db.query(m.User).order_by(m.User.id).all()]


class ActiveIn(BaseModel):
    active: bool


@router.post("/users/{uid}/active")
def set_active(uid: int, b: ActiveIn, u: m.User = Depends(require_manager), db: Session = Depends(get_db)):
    x = db.get(m.User, uid)
    if not x or x.id == u.id:
        raise HTTPException(400, "لا يمكن تغيير هذا الحساب")
    x.active = b.active
    db.commit()
    return {"ok": True}


class ProfileIn(BaseModel):
    name: str


@router.patch("/me")
def update_me(b: ProfileIn, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    if len(b.name.strip()) < 2:
        raise HTTPException(400, "الاسم مطلوب")
    u.name = b.name.strip()[:120]
    db.commit()
    return user_json(u)


class PwIn(BaseModel):
    old: str
    new: str


@router.post("/auth/password")
def change_pw(b: PwIn, u: m.User = Depends(current_user), db: Session = Depends(get_db)):
    if not check_pw(b.old, u.pw_hash):
        raise HTTPException(400, "كلمة المرور الحالية غير صحيحة")
    if len(b.new) < 8:
        raise HTTPException(400, "كلمة المرور الجديدة 8 أحرف على الأقل")
    u.pw_hash = hash_pw(b.new)
    db.commit()
    return {"ok": True}
