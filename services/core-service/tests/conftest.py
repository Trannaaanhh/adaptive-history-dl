import uuid

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles

from src.core.database import Base, get_db
from src.core.security import get_current_user
from src.models.entities import User
from src.services.content_graph import get_graph_cache
from src.main import app


@compiles(PGUUID, "sqlite")
def compile_postgres_uuid_for_sqlite(_type, _compiler, **_kw):
    return "CHAR(32)"


class FakeRedis:
    def __init__(self, fail=False):
        self.values = {}
        self.fail = fail

    async def get(self, key):
        if self.fail:
            raise OSError("redis unavailable")
        return self.values.get(key)

    async def set(self, key, value, ex=None):
        if self.fail:
            raise OSError("redis unavailable")
        self.values[key] = value

    async def delete(self, key):
        if self.fail:
            raise OSError("redis unavailable")
        self.values.pop(key, None)

    async def aclose(self):
        return None


@pytest_asyncio.fixture
async def api_context():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    @event.listens_for(engine.sync_engine, "connect")
    def enable_foreign_keys(connection, _record):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    user_id = uuid.uuid4()
    async with session_factory() as session:
        session.add(User(id=user_id, username="teacher", email="teacher@example.test",
                         password_hash="unused", full_name="Teacher", role="TEACHER", is_active=True))
        await session.commit()

    state = {"role": "TEACHER", "user_id": user_id}
    fake_redis = FakeRedis()

    async def override_db():
        async with session_factory() as session:
            yield session

    async def override_user():
        return User(id=state["user_id"], username="teacher", email="teacher@example.test",
                    password_hash="unused", full_name="Teacher", role=state["role"], is_active=True)

    async def override_cache():
        yield fake_redis

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_graph_cache] = override_cache
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {"client": client, "state": state, "redis": fake_redis, "session_factory": session_factory}
    app.dependency_overrides.clear()
    await engine.dispose()
