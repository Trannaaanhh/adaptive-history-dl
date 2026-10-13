from datetime import timedelta
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from src.core.security import create_access_token, create_refresh_token
from src.models.curriculum import Lesson, Topic
from src.models.entities import User

PREFIX = "/api/v1"


async def create(client, headers, resource, **values):
    response = await client.post(f"{PREFIX}/{resource}", headers=headers["TEACHER"], json={"code": "CODE", "title": "Title", **values})
    assert response.status_code == 201, response.text
    return response.json()


async def hierarchy(client, headers):
    topic = await create(client, headers, "topics")
    chapter = await create(client, headers, "chapters", topic_id=topic["id"])
    lesson = await create(client, headers, "lessons", chapter_id=chapter["id"], summary="Summary", content_markdown="# Lesson")
    return topic, chapter, lesson


@pytest.mark.parametrize("resource", ["topics", "chapters", "lessons"])
async def test_crud_and_duplicate(api, resource):
    client, headers, _, users = api
    values = {"summary": "Summary"}
    if resource in ("chapters", "lessons"):
        topic = await create(client, headers, "topics")
        values["topic_id"] = topic["id"]
    if resource == "lessons":
        chapter = await create(client, headers, "chapters", topic_id=values.pop("topic_id"))
        values["chapter_id"] = chapter["id"]
        values["content_markdown"] = "# Markdown"
    item = await create(client, headers, resource, **values)
    url = f"{PREFIX}/{resource}"
    duplicate = await client.post(url, headers=headers["TEACHER"], json={"code": "CODE", "title": "Duplicate", **values})
    assert duplicate.status_code == 409
    response = await client.get(url, headers=headers["STUDENT"])
    assert response.status_code == 200
    assert [row["id"] for row in response.json()] == [item["id"]]
    if resource == "lessons":
        assert "content_markdown" not in response.json()[0]
        assert item["created_by"] == str(users["TEACHER"])
    detail = await client.get(f"{url}/{item['id']}", headers=headers["STUDENT"])
    assert detail.status_code == 200
    assert detail.json() == item
    updated = await client.patch(f"{url}/{item['id']}", headers=headers["TEACHER"], json={"title": "Updated", "order_index": 2})
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated"
    assert updated.json()["code"] == "CODE"
    assert updated.json()["order_index"] == 2
    assert updated.json()["updated_at"] >= item["updated_at"]
    deleted = await client.delete(f"{url}/{item['id']}", headers=headers["TEACHER"])
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert (await client.get(f"{url}/{item['id']}", headers=headers["STUDENT"])).status_code == 404


async def test_delete_dependencies_and_no_cascade(api):
    client, headers, _, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    for resource, item in (("topics", topic), ("chapters", chapter)):
        result = await client.delete(f"{PREFIX}/{resource}/{item['id']}", headers=headers["TEACHER"])
        assert result.status_code == 409
    assert (await client.get(f"{PREFIX}/lessons/{lesson['id']}", headers=headers["STUDENT"])).status_code == 200
    for resource, item in (("lessons", lesson), ("chapters", chapter), ("topics", topic)):
        assert (await client.delete(f"{PREFIX}/{resource}/{item['id']}", headers=headers["TEACHER"])).status_code == 204


@pytest.mark.parametrize("resource,parent", [("chapters", "topic_id"), ("lessons", "chapter_id")])
async def test_filter_parent_and_scope(api, resource, parent):
    client, headers, _, _ = api
    first_topic = await create(client, headers, "topics", code="T1")
    second_topic = await create(client, headers, "topics", code="T2")
    parents = [first_topic, second_topic]
    if resource == "lessons":
        parents = [await create(client, headers, "chapters", topic_id=item["id"]) for item in parents]
    children = [await create(client, headers, resource, **{parent: item["id"], "summary": "Summary"}) for item in parents]
    for item, child in zip(parents, children):
        result = await client.get(f"{PREFIX}/{resource}", params={parent: item["id"]}, headers=headers["STUDENT"])
        assert result.status_code == 200
        assert [row["id"] for row in result.json()] == [child["id"]]
    assert len((await client.get(f"{PREFIX}/{resource}", headers=headers["TEACHER"])).json()) == 2
    invalid = str(uuid4())
    assert (await client.get(f"{PREFIX}/{resource}", params={parent: invalid}, headers=headers["STUDENT"])).status_code == 404
    assert (await client.post(f"{PREFIX}/{resource}", json={parent: invalid, "code": "X", "title": "Title", "summary": "Summary"}, headers=headers["TEACHER"])).status_code == 404
    assert (await client.patch(f"{PREFIX}/{resource}/{children[0]['id']}", json={parent: invalid}, headers=headers["TEACHER"])).status_code == 404
    # Moving into a parent with the same code is a conflict.
    assert (await client.patch(f"{PREFIX}/{resource}/{children[0]['id']}", json={parent: parents[1]["id"]}, headers=headers["TEACHER"])).status_code == 409
    moved = await client.patch(f"{PREFIX}/{resource}/{children[0]['id']}", json={parent: parents[1]["id"], "code": "MOVED"}, headers=headers["TEACHER"])
    assert moved.status_code == 200
    assert moved.json()[parent] == parents[1]["id"]


@pytest.mark.parametrize("resource", ["topics", "chapters", "lessons"])
async def test_missing_records_and_update_duplicate(api, resource):
    client, headers, _, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    values = {"chapters": {"topic_id": topic["id"]}, "lessons": {"chapter_id": chapter["id"], "summary": "Summary"}}.get(resource, {})
    second = await create(client, headers, resource, code="SECOND", **values)
    duplicate = await client.patch(f"{PREFIX}/{resource}/{second['id']}", json={"code": "CODE"}, headers=headers["TEACHER"])
    assert duplicate.status_code == 409
    assert (await client.get(f"{PREFIX}/{resource}/{second['id']}", headers=headers["STUDENT"])).json()["code"] == "SECOND"
    missing = f"{PREFIX}/{resource}/{uuid4()}"
    assert (await client.get(missing, headers=headers["TEACHER"])).status_code == 404
    assert (await client.patch(missing, json={"title": "X"}, headers=headers["TEACHER"])).status_code == 404
    assert (await client.delete(missing, headers=headers["TEACHER"])).status_code == 404


@pytest.mark.parametrize("resource", ["topics", "chapters", "lessons"])
async def test_student_forbidden_writes(api, resource):
    client, headers, _, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    item = {"topics": topic, "chapters": chapter, "lessons": lesson}[resource]
    payload = {"code": "NEW", "title": "Title", "summary": "Summary"}
    if resource == "chapters":
        payload["topic_id"] = topic["id"]
    if resource == "lessons":
        payload["chapter_id"] = chapter["id"]
    assert (await client.post(f"{PREFIX}/{resource}", json=payload, headers=headers["STUDENT"])).status_code == 403
    assert (await client.patch(f"{PREFIX}/{resource}/{item['id']}", json={"title": "Changed"}, headers=headers["STUDENT"])).status_code == 403
    assert (await client.delete(f"{PREFIX}/{resource}/{item['id']}", headers=headers["STUDENT"])).status_code == 403


@pytest.mark.parametrize("resource", ["topics", "chapters", "lessons"])
@pytest.mark.parametrize("bad", [{"code": ""}, {"code": " "}, {"code": "x" * 51}, {"title": ""}, {"title": "x" * 201}, {"id": str(uuid4())}, {"created_at": "2026-01-01T00:00:00Z"}, {"created_by": str(uuid4())}, {"order_index": 2**31}])
async def test_validation(api, resource, bad):
    client, headers, _, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    payload = {"code": "NEW", "title": "Title", "summary": "Summary"}
    item = {"topics": topic, "chapters": chapter, "lessons": lesson}[resource]
    if resource == "chapters":
        payload["topic_id"] = topic["id"]
    if resource == "lessons":
        payload["chapter_id"] = chapter["id"]
    assert (await client.post(f"{PREFIX}/{resource}", json={**payload, **bad}, headers=headers["TEACHER"])).status_code == 422
    assert (await client.patch(f"{PREFIX}/{resource}/{item['id']}", json=bad, headers=headers["TEACHER"])).status_code == 422


@pytest.mark.parametrize("bad", [{"summary": ""}, {"summary": " "}, {"summary": None}, {"event_date": "x" * 51}, {"location": "x" * 151}, {"chapter_id": None}, {"coordinate_x": None}, {"coordinate_y": "NaN"}])
async def test_lesson_validation(api, bad):
    client, headers, _, _ = api
    _, chapter, lesson = await hierarchy(client, headers)
    payload = {"chapter_id": chapter["id"], "code": "NEW", "title": "Title", "summary": "Summary"}
    assert (await client.post(f"{PREFIX}/lessons", json={**payload, **bad}, headers=headers["TEACHER"])).status_code == 422
    assert (await client.patch(f"{PREFIX}/lessons/{lesson['id']}", json=bad, headers=headers["TEACHER"])).status_code == 422


@pytest.mark.parametrize("resource", ["topics", "chapters", "lessons"])
async def test_required_fields_and_null_updates(api, resource):
    client, headers, _, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    item = {"topics": topic, "chapters": chapter, "lessons": lesson}[resource]
    assert (await client.post(f"{PREFIX}/{resource}", json={}, headers=headers["TEACHER"])).status_code == 422
    for field in ("code", "title", "order_index"):
        assert (await client.patch(f"{PREFIX}/{resource}/{item['id']}", json={field: None}, headers=headers["TEACHER"])).status_code == 422


async def test_optional_fields_and_order(api):
    client, headers, _, _ = api
    topic = await create(client, headers, "topics", order_index=10, description="Description")
    earlier = await create(client, headers, "topics", code="EARLIER", order_index=-1)
    result = await client.get(f"{PREFIX}/topics", headers=headers["STUDENT"])
    assert [row["id"] for row in result.json()] == [earlier["id"], topic["id"]]
    assert (await client.patch(f"{PREFIX}/topics/{topic['id']}", json={"description": None, "summary": None}, headers=headers["TEACHER"])).status_code == 200
    chapter = await create(client, headers, "chapters", topic_id=topic["id"])
    lesson = await create(client, headers, "lessons", chapter_id=chapter["id"], summary="Summary", event_date="1945", location="Hanoi", coordinate_x=12.5, coordinate_y=-2)
    assert lesson["coordinate_x"] == 12.5
    assert lesson["coordinate_y"] == -2
    assert (await client.patch(f"{PREFIX}/lessons/{lesson['id']}", json={"event_date": None, "location": None, "content_markdown": None}, headers=headers["TEACHER"])).status_code == 200


async def test_jwt_authentication(api):
    client, headers, sessions, users = api
    tokens = [None, "invalid", create_refresh_token(users["STUDENT"]), create_access_token(uuid4()), create_access_token("invalid-subject"), create_access_token(users["STUDENT"], timedelta(seconds=-1))]
    for token in tokens:
        result = await client.get(f"{PREFIX}/topics", headers={} if token is None else {"Authorization": f"Bearer {token}"})
        assert result.status_code == 401
        assert result.headers["www-authenticate"] == "Bearer"
    async with sessions() as session:
        user = await session.get(User, users["STUDENT"])
        user.is_active = False
        await session.commit()
    assert (await client.get(f"{PREFIX}/topics", headers=headers["STUDENT"])).status_code == 401
    assert (await client.post(f"{PREFIX}/topics", json={"code": "X", "title": "X"}, headers=headers["ADMIN"])).status_code == 403


async def test_graph_route_uses_curriculum_topic_model(api):
    client, headers, _, _ = api
    topic = await create(client, headers, "topics")
    result = await client.get(f"{PREFIX}/topics/graph", headers=headers["STUDENT"])
    assert result.status_code == 200
    assert result.json() == {
        "nodes": [{"id": topic["id"], "code": topic["code"], "title": topic["title"], "coordinate_x": 0, "coordinate_y": 0}],
        "edges": [],
    }


async def test_db_constraints_and_safe_conflict(api):
    from sqlalchemy.exc import IntegrityError
    from src.services.crud import ServiceError
    from src.services.topic_service import TopicService

    client, headers, sessions, _ = api
    topic, chapter, lesson = await hierarchy(client, headers)
    async with sessions() as session:
        # Exercise commit fallback, bypassing the friendly duplicate precheck.
        session.add(Topic(code="CODE", title="Duplicate"))
        with pytest.raises(ServiceError) as error:
            await TopicService(session).commit()
        assert error.value.status_code == 409
        assert "SQL" not in error.value.message
        assert (await session.execute(select(Topic))).scalars().first() is not None
        parent = await session.get(Topic, UUID(topic["id"]))
        await session.delete(parent)
        with pytest.raises(IntegrityError):
            await session.commit()
        await session.rollback()
        assert await session.get(Lesson, UUID(lesson["id"])) is not None


async def test_parent_disappears_before_commit(api):
    from src.models.curriculum import Chapter
    from src.services.chapter_service import ChapterService
    from src.services.crud import ServiceError

    _, _, sessions, _ = api
    missing_parent = uuid4()
    async with sessions() as session:
        session.add(Chapter(topic_id=missing_parent, code="RACE", title="Title"))
        with pytest.raises(ServiceError) as error:
            await ChapterService(session).commit(missing_parent)
        assert error.value.status_code == 404
        assert error.value.message == "Topic not found"


async def test_unexpected_db_error_not_exposed(api, monkeypatch):
    from sqlalchemy.exc import SQLAlchemyError
    from src.services.topic_service import TopicService

    client, headers, _, _ = api

    async def fail_commit(self, parent_id=None):
        raise SQLAlchemyError("private SQL statement and database details")

    monkeypatch.setattr(TopicService, "commit", fail_commit)
    result = await client.post(f"{PREFIX}/topics", json={"code": "NEW", "title": "Title"}, headers=headers["TEACHER"])
    assert result.status_code == 500
    assert "private" not in result.text
    assert "SQL" not in result.text
