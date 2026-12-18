from fastapi import Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from .db import get_db
from .models import User
from .security import read_token

STAFF = ("specialist", "manager")


def current_user(
    authorization: str = Header(default=""),
    token: str = Query(default=""),  # للتنزيل عبر روابط مباشرة
    db: Session = Depends(get_db),
) -> User:
    raw = authorization[7:] if authorization.lower().startswith("bearer ") else token
    uid = read_token(raw) if raw else None
    user = db.get(User, uid) if uid else None
    if not user or not user.active:
        raise HTTPException(401, "انتهت الجلسة. سجّل الدخول من جديد")
    return user


def require_staff(user: User = Depends(current_user)) -> User:
    if user.role not in STAFF:
        raise HTTPException(403, "هذه الصفحة لفريق إدارة التميز")
    return user


def require_manager(user: User = Depends(current_user)) -> User:
    if user.role != "manager":
        raise HTTPException(403, "هذا الإجراء لمدير الإدارة فقط")
    return user
