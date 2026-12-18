from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, deferred, mapped_column, relationship

JSONType = JSON().with_variant(JSONB(), "postgresql")


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "wq_users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(190), unique=True, index=True)
    pw_hash: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20))  # ambassador | specialist | manager
    dept: Mapped[str] = mapped_column(String(120), default="")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Invite(Base):
    __tablename__ = "wq_invites"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    role: Mapped[str] = mapped_column(String(20))
    dept: Mapped[str] = mapped_column(String(120), default="")
    max_uses: Mapped[int] = mapped_column(Integer, default=1)
    uses: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("wq_users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Procedure(Base):
    __tablename__ = "wq_procedures"
    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("wq_users.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    dept: Mapped[str] = mapped_column(String(120), default="")
    # analyzing | reviewing | ready | submitted | returned | recommended | approved | failed
    status: Mapped[str] = mapped_column(String(20), default="analyzing", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    owner: Mapped[User] = relationship(lazy="joined")
    versions: Mapped[list["Version"]] = relationship(back_populates="procedure", order_by="Version.n")


class Version(Base):
    __tablename__ = "wq_versions"
    id: Mapped[int] = mapped_column(primary_key=True)
    procedure_id: Mapped[int] = mapped_column(ForeignKey("wq_procedures.id"), index=True)
    n: Mapped[int] = mapped_column(Integer, default=1)
    author_id: Mapped[int] = mapped_column(ForeignKey("wq_users.id"))
    file_name: Mapped[str] = mapped_column(String(255))
    file_kind: Mapped[str] = mapped_column(String(10))  # docx | pdf
    original: Mapped[bytes] = deferred(mapped_column(LargeBinary))
    status: Mapped[str] = mapped_column(String(20), default="analyzing")  # analyzing | ready | failed
    error: Mapped[str] = mapped_column(Text, default="")
    ai_model: Mapped[str] = mapped_column(String(60), default="")
    analysis: Mapped[dict | None] = mapped_column(JSONType, nullable=True)  # ما استخرجه النموذج، لا يتغير
    state: Mapped[dict | None] = mapped_column(JSONType, nullable=True)  # الحالة الحالية بعد قرارات السفير
    sections: Mapped[list | None] = mapped_column(JSONType, nullable=True)  # أقسام وُجدت في الملف
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    procedure: Mapped[Procedure] = relationship(back_populates="versions")
    author: Mapped[User] = relationship(lazy="joined")


class Event(Base):
    """سجل كل ما فعله السفير، ويُعرض للمختص في تقرير الجاهزية."""
    __tablename__ = "wq_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("wq_versions.id"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("wq_users.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(40))
    text: Mapped[str] = mapped_column(Text)
    before: Mapped[dict | None] = mapped_column(JSONType, nullable=True)
    after: Mapped[dict | None] = mapped_column(JSONType, nullable=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Submission(Base):
    __tablename__ = "wq_submissions"
    id: Mapped[int] = mapped_column(primary_key=True)
    procedure_id: Mapped[int] = mapped_column(ForeignKey("wq_procedures.id"), index=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("wq_versions.id"))
    submitted_by: Mapped[int] = mapped_column(ForeignKey("wq_users.id"))
    include_vsdx: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)  # pending|returned|recommended|approved
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    decided_by: Mapped[int | None] = mapped_column(ForeignKey("wq_users.id"), nullable=True)
    procedure: Mapped[Procedure] = relationship(lazy="joined")
    version: Mapped[Version] = relationship(lazy="joined")
    submitter: Mapped[User] = relationship(foreign_keys=[submitted_by], lazy="joined")
    notes: Mapped[list["Note"]] = relationship(order_by="Note.at")


class Note(Base):
    __tablename__ = "wq_notes"
    id: Mapped[int] = mapped_column(primary_key=True)
    submission_id: Mapped[int] = mapped_column(ForeignKey("wq_submissions.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("wq_users.id"))
    kind: Mapped[str] = mapped_column(String(20))  # comment | return | recommend | approve
    text: Mapped[str] = mapped_column(Text, default="")
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    user: Mapped[User] = relationship(lazy="joined")


class Notification(Base):
    __tablename__ = "wq_notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("wq_users.id"), index=True)
    text: Mapped[str] = mapped_column(Text)
    link: Mapped[str] = mapped_column(String(200), default="")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
