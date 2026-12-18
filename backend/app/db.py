import logging
from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from .config import settings

log = logging.getLogger("wathiq.db")


def _normalize(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


DATABASE_URL = _normalize(settings.database_url)
IS_PG = DATABASE_URL.startswith("postgresql")
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from .models import Base

    Base.metadata.create_all(engine)
    if IS_PG:
        # Supabase يكشف جداول public عبر واجهة البيانات، نفعّل RLS دون سياسات فتُغلق عن العموم.
        # الخادم يتصل بدور يتجاوز RLS فلا يتأثر.
        with engine.begin() as c:
            for t in Base.metadata.tables:
                c.execute(text(f'ALTER TABLE "{t}" ENABLE ROW LEVEL SECURITY'))
        log.info("RLS enabled on %d tables", len(Base.metadata.tables))
