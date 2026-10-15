import sys
from pathlib import Path

import psycopg2
import pytest
from fastapi.testclient import TestClient

SERVICE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVICE_ROOT))

from src.core.config import settings
from src.core.security import create_access_token
from src.main import app


@pytest.fixture(scope="session")
def api():
    with TestClient(app) as client:
        yield client


@pytest.fixture
def principals():
    import uuid

    teacher_id, student_id = uuid.uuid4(), uuid.uuid4()
    suffix = uuid.uuid4().hex
    conn = psycopg2.connect(settings.SYNC_DATABASE_URL.replace("postgresql+psycopg2://", "postgresql://"))
    try:
        with conn:
            with conn.cursor() as cur:
                for user_id, role, username in (
                    (teacher_id, "TEACHER", f"pytest_teacher_{suffix}"),
                    (student_id, "STUDENT", f"pytest_student_{suffix}"),
                ):
                    cur.execute(
                        "INSERT INTO users (id, username, email, password_hash, full_name, role, is_active) "
                        "VALUES (%s, %s, %s, %s, %s, %s, TRUE)",
                        (str(user_id), username, f"{username}@example.test", "not-used", username, role),
                    )
        yield {
            "teacher": {"Authorization": f"Bearer {create_access_token(teacher_id)}"},
            "student": {"Authorization": f"Bearer {create_access_token(student_id)}"},
            "suffix": suffix,
        }
    finally:
        with conn:
            with conn.cursor() as cur:
                    cur.execute("DELETE FROM users WHERE id IN (%s, %s)", (str(teacher_id), str(student_id)))
        conn.close()


@pytest.fixture
def graph_cleanup(principals):
    """Remove only records created by a test, including after assertion failures."""
    yield principals["suffix"]
    conn = psycopg2.connect(settings.SYNC_DATABASE_URL.replace("postgresql+psycopg2://", "postgresql://"))
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM historical_topics WHERE code LIKE %s", (f"PYTEST_{principals['suffix']}%",))
                topic_ids = [row[0] for row in cur.fetchall()]
                if topic_ids:
                    topic_ids = [str(topic_id) for topic_id in topic_ids]
                    cur.execute("DELETE FROM topic_relations WHERE source_topic_id = ANY(%s::uuid[]) OR target_topic_id = ANY(%s::uuid[])", (topic_ids, topic_ids))
                    cur.execute("DELETE FROM questions WHERE topic_id = ANY(%s::uuid[])", (topic_ids,))
                    cur.execute("DELETE FROM historical_topics WHERE id = ANY(%s::uuid[])", (topic_ids,))
                cur.execute("DELETE FROM historical_periods WHERE slug LIKE %s", (f"pytest-{principals['suffix']}%",))
        from redis import Redis
        with Redis.from_url(settings.REDIS_URL) as redis:
            keys = list(redis.scan_iter(match="topics:graph:v2:*"))
            if keys:
                redis.delete(*keys)
    finally:
        conn.close()


def make_period(api, auth, suffix):
    response = api.post("/api/v1/topics/periods", headers=auth["teacher"], json={
        "name": "Pytest period", "slug": f"pytest-{suffix}-period", "start_year": 2000,
        "end_year": 2005, "description": "Integration test", "order_index": 0,
    })
    assert response.status_code == 201, response.text
    return response.json()


def make_topic(api, auth, suffix, period_id, code_suffix):
    response = api.post("/api/v1/topics", headers=auth["teacher"], json={
        "code": f"PYTEST_{suffix}_{code_suffix}", "title": f"Pytest topic {code_suffix}",
        "period_id": period_id, "summary": "Integration test summary", "content_markdown": "# Test",
    })
    assert response.status_code == 201, response.text
    return response.json()


def insert_question_for_topic(public_topic_id):
    import uuid

    conn = psycopg2.connect(settings.SYNC_DATABASE_URL.replace("postgresql+psycopg2://", "postgresql://"))
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM historical_topics WHERE public_id = %s", (public_topic_id,))
                row = cur.fetchone()
                assert row is not None
                cur.execute(
                    "INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) "
                    "VALUES (%s, %s, %s, 'MEDIUM', 0, 1, 0.25, 'pytest', 'pytest')",
                    (str(uuid.uuid4()), str(row[0]), f"pytest question {uuid.uuid4()}"),
                )
    finally:
        conn.close()
