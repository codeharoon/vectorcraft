from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Any, List, Optional

from dotenv import load_dotenv
from sqlalchemy import JSON, Index, Integer, String, Text, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_ROOT_DIR = _BACKEND_DIR.parent

# Load .env from project root and backend/ without overriding explicit shell/Docker vars
load_dotenv(_ROOT_DIR / ".env", override=False)
load_dotenv(_BACKEND_DIR / ".env", override=False)

DEFAULT_DATABASE_URL = (
    "postgresql+psycopg://vectorcraft:vectorcraft@127.0.0.1:5432/vectorcraft"
)


def normalize_database_url(url: Optional[str] = None) -> str:
    raw = (url or os.environ.get("DATABASE_URL") or DEFAULT_DATABASE_URL).strip()
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw[len("postgresql://") :]
    return raw


class Base(DeclarativeBase):
    pass


class BlogPostModel(Base):
    __tablename__ = "blog_posts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    excerpt: Mapped[str] = mapped_column(Text, nullable=False, default="")
    content: Mapped[str] = mapped_column(Text, nullable=False, default="")
    cover_image: Mapped[str] = mapped_column(String(600), nullable=False, default="")
    category: Mapped[str] = mapped_column(String(80), nullable=False, default="Guides", index=True)
    tags: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    faqs: Mapped[List[dict[str, str]]] = mapped_column(JSON, nullable=False, default=list)
    author: Mapped[str] = mapped_column(String(120), nullable=False, default="VectorCraft Editorial")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft", index=True)
    seo_title: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    seo_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    reading_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False)
    published_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True, index=True)

    __table_args__ = (
        Index("idx_blog_status_published", "status", "published_at"),
    )


class PageOverrideModel(Base):
    __tablename__ = "page_overrides"

    page_key: Mapped[str] = mapped_column(String(180), primary_key=True)
    seo_title: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    seo_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    h1: Mapped[str] = mapped_column(String(260), nullable=False, default="")
    subtitle: Mapped[str] = mapped_column(Text, nullable=False, default="")
    faqs: Mapped[Optional[List[dict[str, str]]]] = mapped_column(JSON, nullable=True, default=None)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False)


_ENGINE_LOCK = threading.Lock()
_ENGINE: Optional[Engine] = None
_ENGINE_URL: Optional[str] = None
_SESSION_FACTORY: Optional[sessionmaker[Session]] = None


def get_engine() -> Engine:
    global _ENGINE, _ENGINE_URL, _SESSION_FACTORY
    url = normalize_database_url()
    with _ENGINE_LOCK:
        if _ENGINE is not None and _ENGINE_URL == url:
            return _ENGINE
        if _ENGINE is not None:
            _ENGINE.dispose()

        kwargs: dict[str, Any] = {"pool_pre_ping": True}
        if url.startswith("postgresql"):
            kwargs.update({"pool_size": 5, "max_overflow": 10})

        _ENGINE = create_engine(url, **kwargs)
        _ENGINE_URL = url
        _SESSION_FACTORY = sessionmaker(bind=_ENGINE, expire_on_commit=False)
        return _ENGINE


def get_session() -> Session:
    get_engine()
    assert _SESSION_FACTORY is not None
    return _SESSION_FACTORY()


def reset_engine() -> None:
    global _ENGINE, _ENGINE_URL, _SESSION_FACTORY
    with _ENGINE_LOCK:
        if _ENGINE is not None:
            _ENGINE.dispose()
        _ENGINE = None
        _ENGINE_URL = None
        _SESSION_FACTORY = None
