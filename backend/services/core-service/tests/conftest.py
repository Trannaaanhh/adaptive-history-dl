from uuid import uuid4

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from src.core.database import Base, get_db
from src.core.security import create_access_token
from src.main import app
from src.models.curriculum import Chapter, Lesson, Topic
from src.models.curriculum_graph import CurriculumTopicRelation
from src.models.entities import HistoricalPeriod, HistoricalTopic, StudentTopicMastery, TopicRelation, User


@pytest_asyncio.fixture
async def api():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")

    @event.listens_for(engine.sync_engine, "connect")
    def enable_foreign_keys(connection, record):
        connection.execute("PRAGMA foreign_keys=ON")

    tables = [User.__table__, HistoricalPeriod.__table__, HistoricalTopic.__table__, TopicRelation.__table__, StudentTopicMastery.__table__, Topic.__table__, Chapter.__table__, Lesson.__table__, CurriculumTopicRelation.__table__]
    async with engine.begin() as connection:
        await connection.run_sync(lambda conn: Base.metadata.create_all(conn, tables=tables))
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    users = {}
    async with sessions() as session:
        for role in ("STUDENT", "TEACHER", "ADMIN"):
            user = User(id=uuid4(), username=role, email=f"{role.lower()}@example.com", full_name=role, password_hash="unused", role=role, is_active=True)
            session.add(user)
            users[role] = user.id
        await session.commit()

    async def override_db():
        async with sessions() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    headers = {role: {"Authorization": f"Bearer {create_access_token(user_id)}"} for role, user_id in users.items()}
    try:
        async with AsyncClient(transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://test") as client:
            yield client, headers, sessions, users
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()
