import importlib.util
from pathlib import Path
from uuid import UUID

import pytest
from pydantic import ValidationError

from src.schemas.content_graph import (
    GraphEdge,
    GraphNode,
    PeriodCreate,
    RelationCreate,
    TopicPositionPatch,
)
from src.services.content_graph import ensure_acyclic


ROOT = Path(__file__).resolve().parents[3]
SEED_SCRIPT = ROOT / "scripts" / "seed_database.py"
spec = importlib.util.spec_from_file_location("seed_database", SEED_SCRIPT)
seed_database = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seed_database)


def fixture_seed():
    period_id = "a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    ids = [f"c{i:07d}-cccc-cccc-cccc-cccccccccccc" for i in range(1, 5)]
    return {
        "users": [],
        "historical_periods": [{
            "id": period_id, "name": "Period", "slug": "period", "start_year": 1,
            "end_year": 2, "description": None, "order_index": 0,
        }],
        "historical_topics": [{
            "id": topic_id, "period_id": period_id, "code": f"T{i}", "title": f"Topic {i}",
            "summary": "Summary", "content_markdown": "## Content", "event_date": None,
            "location": None, "coordinate_x": float(i), "coordinate_y": float(i + 1),
        } for i, topic_id in enumerate(ids, 1)],
        "topic_relations": [{
            "id": f"e{i:07d}-eeee-eeee-eeee-eeeeeeeeeeee",
            "source_topic_id": ids[i - 1], "target_topic_id": ids[i],
            "relation_type": relation, "min_mastery_required": 0.6, "description": "relation",
        } for i, relation in enumerate(("PREREQUISITE", "CAUSAL", "CHRONOLOGICAL"), 1)],
        "questions": [], "historical_artifacts": [], "historical_personas": [],
    }


def test_seed_validator_accepts_small_valid_connected_dag():
    counts = seed_database.validate(fixture_seed(), release=True)
    assert counts["historical_topics"] == 4
    assert counts["topic_relations"] == 3


def test_seed_validator_rejects_cycle():
    data = fixture_seed()
    data["topic_relations"][-1]["target_topic_id"] = data["historical_topics"][0]["id"]
    with pytest.raises(ValueError, match="cycle"):
        seed_database.validate(data)


def test_seed_validator_rejects_duplicate_code():
    data = fixture_seed()
    data["historical_topics"][1]["code"] = data["historical_topics"][0]["code"]
    with pytest.raises(ValueError, match="duplicate topic code"):
        seed_database.validate(data)


def test_seed_validator_rejects_orphan_question_topic():
    data = fixture_seed()
    data["questions"] = [{
        "id": "f0000001-0000-0000-0000-000000000000",
        "topic_id": "f0000000-0000-0000-0000-000000000000",
        "content": "Question", "difficulty_level": "EASY", "irt_b": 0.0,
        "irt_a": 1.0, "irt_c": 0.2, "explanation": "Explanation",
        "source_reference": "",
    }]
    with pytest.raises(ValueError, match="unknown question topic"):
        seed_database.validate(data)


def test_seed_validator_rejects_orphan_artifact_topic():
    data = fixture_seed()
    data["historical_artifacts"] = [{
        "id": "f0000002-0000-0000-0000-000000000000", "name": "Artifact", "era": "era",
        "location": "location", "description": "description", "audio_narrative_url": None,
        "primary_image_url": None, "linked_topic_id": "f0000000-0000-0000-0000-000000000000",
    }]
    with pytest.raises(ValueError, match="unknown artifact topic"):
        seed_database.validate(data)


def test_seed_validator_rejects_duplicate_period_slug():
    data = fixture_seed()
    data["historical_periods"].append({
        "id": "b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb", "name": "Another period",
        "slug": "period", "start_year": 3, "end_year": 4,
        "description": None, "order_index": 1,
    })
    with pytest.raises(ValueError, match="duplicate period slug"):
        seed_database.validate(data)


def test_seed_validator_rejects_disconnected_graph():
    data = fixture_seed()
    extra_id = "c0000005-cccc-cccc-cccc-cccccccccccc"
    data["historical_topics"].append({
        "id": extra_id, "period_id": data["historical_periods"][0]["id"], "code": "T5",
        "title": "Topic 5", "summary": "Summary", "content_markdown": "## Content",
        "event_date": None, "location": None, "coordinate_x": 5.0, "coordinate_y": 6.0,
    })
    data["topic_relations"] = [
        data["topic_relations"][0], data["topic_relations"][1],
        {**data["topic_relations"][2], "source_topic_id": data["historical_topics"][3]["id"],
         "target_topic_id": extra_id},
        {"id": "e0000004-eeee-eeee-eeee-eeeeeeeeeeee",
         "source_topic_id": data["historical_topics"][0]["id"],
         "target_topic_id": data["historical_topics"][2]["id"],
         "relation_type": "PREREQUISITE", "min_mastery_required": 0.6, "description": "relation"},
    ]
    with pytest.raises(ValueError, match="disconnected"):
        seed_database.validate(data)


def test_period_and_relation_schema_validation():
    with pytest.raises(ValidationError):
        PeriodCreate(name="Period", slug="p", start_year=2, end_year=1)
    topic_a = UUID("c0000001-cccc-cccc-cccc-cccccccccccc")
    with pytest.raises(ValidationError):
        RelationCreate(source_topic_id=topic_a, target_topic_id=topic_a)
    with pytest.raises(ValidationError):
        RelationCreate(source_topic_id=topic_a, target_topic_id="c0000002-cccc-cccc-cccc-cccccccccccc", min_mastery_required=1.1)


def test_position_patch_accepts_only_coordinates_and_graph_ids_are_strings():
    with pytest.raises(ValidationError):
        TopicPositionPatch(coordinate_x=1, coordinate_y=2, title="extra")
    node = GraphNode(id=UUID("c0000001-cccc-cccc-cccc-cccccccccccc"), code="T", title="T",
                     period_id=UUID("a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa"), coordinate_x=1, coordinate_y=2)
    edge = GraphEdge(id=UUID("e0000001-eeee-eeee-eeee-eeeeeeeeeeee"), source=node.id, target=node.id,
                     relation_type="CHRONOLOGICAL", min_mastery_required=0.6)
    assert isinstance(node.id, str) and isinstance(node.period_id, str)
    assert isinstance(edge.id, str) and isinstance(edge.source, str) and isinstance(edge.target, str)
    assert set(node.model_dump()) == {"id", "code", "title", "period_id", "coordinate_x", "coordinate_y"}


def test_cycle_check_accepts_dag_and_rejects_back_edge():
    a, b, c = (UUID(int=i) for i in (1, 2, 3))
    ensure_acyclic([(a, b), (b, c)], a, c)
    with pytest.raises(ValueError, match="chu trình"):
        ensure_acyclic([(a, b), (b, c)], c, a)


@pytest.mark.asyncio
async def test_api_auth_crud_graph_cycle_cache_and_reference_conflicts(api_context):
    client = api_context["client"]
    state = api_context["state"]
    redis = api_context["redis"]

    state["role"] = "ADMIN"
    denied = await client.post("/api/v1/topics/periods", json={
        "name": "Period", "slug": "period", "start_year": 1945, "end_year": 1954,
    })
    assert denied.status_code == 403
    state["role"] = "TEACHER"

    created_period = await client.post("/api/v1/topics/periods", json={
        "name": "Period", "slug": "period", "start_year": 1945, "end_year": 1954,
    })
    assert created_period.status_code == 201
    period_id = created_period.json()["id"]
    assert isinstance(period_id, str)
    duplicate = await client.post("/api/v1/topics/periods", json={
        "name": "Duplicate", "slug": "period", "start_year": 1945, "end_year": 1954,
    })
    assert duplicate.status_code == 409
    bad_period = await client.post("/api/v1/topics/periods", json={
        "name": "Bad", "slug": "bad", "start_year": 1955, "end_year": 1954,
    })
    assert bad_period.status_code == 422

    topic_ids = []
    for n in range(3):
        response = await client.post("/api/v1/topics", json={
            "period_id": period_id, "code": f"T{n}", "title": f"Topic {n}",
            "summary": "A summary", "content_markdown": "## Lesson", "coordinate_x": n + 1,
            "coordinate_y": n + 2,
        })
        assert response.status_code == 201
        topic_ids.append(response.json()["id"])

    listing = await client.get("/api/v1/topics")
    assert listing.status_code == 200
    assert "content_markdown" not in listing.json()[0]
    detail = await client.get(f"/api/v1/topics/{topic_ids[0]}")
    assert detail.status_code == 200 and "content_markdown" in detail.json()
    assert (await client.patch(f"/api/v1/topics/{topic_ids[0]}/position", json={
        "coordinate_x": 88, "coordinate_y": 44, "title": "not allowed",
    })).status_code == 422

    first_edge = await client.post("/api/v1/topics/relations", json={
        "source_topic_id": topic_ids[0], "target_topic_id": topic_ids[1],
        "relation_type": "PREREQUISITE", "min_mastery_required": 0.6,
        "description": "Prerequisite",
    })
    duplicate_edge = await client.post("/api/v1/topics/relations", json={
        "source_topic_id": topic_ids[0], "target_topic_id": topic_ids[1],
        "relation_type": "PREREQUISITE", "description": "Duplicate",
    })
    second_edge = await client.post("/api/v1/topics/relations", json={
        "source_topic_id": topic_ids[1], "target_topic_id": topic_ids[2],
        "relation_type": "CAUSAL", "description": "Causal",
    })
    assert first_edge.status_code == 201 and second_edge.status_code == 201
    assert duplicate_edge.status_code == 409
    bad_edge = await client.post("/api/v1/topics/relations", json={
        "source_topic_id": topic_ids[2], "target_topic_id": topic_ids[0],
        "relation_type": "CHRONOLOGICAL", "description": "Would create a cycle",
    })
    assert bad_edge.status_code == 422
    updated = await client.put(f"/api/v1/topics/relations/{second_edge.json()['id']}", json={
        "source_topic_id": topic_ids[1], "target_topic_id": topic_ids[2],
        "relation_type": "CHRONOLOGICAL", "min_mastery_required": 0.7,
        "description": "Updated relation",
    })
    assert updated.status_code == 200
    update_cycle = await client.put(f"/api/v1/topics/relations/{first_edge.json()['id']}", json={
        "source_topic_id": topic_ids[2], "target_topic_id": topic_ids[1],
        "relation_type": "CAUSAL", "description": "Would create a cycle",
    })
    assert update_cycle.status_code == 422

    graph = await client.get("/api/v1/topics/graph")
    assert graph.status_code == 200
    node_keys = {"id", "code", "title", "period_id", "coordinate_x", "coordinate_y"}
    edge_keys = {"id", "source", "target", "relation_type", "min_mastery_required", "description"}
    assert set(graph.json()["nodes"][0]) == node_keys
    assert set(graph.json()["edges"][0]) == edge_keys
    assert all(isinstance(graph.json()["nodes"][0][key], str) for key in ("id", "period_id"))
    assert all(isinstance(graph.json()["edges"][0][key], str) for key in ("id", "source", "target"))
    assert redis.values
    state["role"] = "STUDENT"
    assert (await client.get("/api/v1/topics/graph")).status_code == 200
    state["role"] = "TEACHER"
    await client.patch(f"/api/v1/topics/{topic_ids[0]}/position", json={"coordinate_x": 99, "coordinate_y": 33})
    assert not redis.values

    reference_conflict = await client.delete(f"/api/v1/topics/{topic_ids[1]}")
    assert reference_conflict.status_code == 409
    assert "topic_relations" in reference_conflict.json()["detail"]
    assert (await client.delete(f"/api/v1/topics/relations/{first_edge.json()['id']}")).status_code == 204
    assert (await client.delete(f"/api/v1/topics/relations/{second_edge.json()['id']}")).status_code == 204
    assert (await client.delete(f"/api/v1/topics/{topic_ids[1]}")).status_code == 204
    period_conflict = await client.delete(f"/api/v1/topics/periods/{period_id}")
    assert period_conflict.status_code == 409
    assert "historical_topics" in period_conflict.json()["detail"]


@pytest.mark.asyncio
async def test_graph_and_writes_fall_back_when_redis_is_unavailable(api_context):
    client = api_context["client"]
    api_context["redis"].fail = True
    response = await client.get("/api/v1/topics/graph")
    assert response.status_code == 200
    created = await client.post("/api/v1/topics/periods", json={
        "name": "Redis down", "slug": "redis-down", "start_year": 1, "end_year": 2,
    })
    assert created.status_code == 201


@pytest.mark.asyncio
async def test_content_graph_reads_are_public_and_writes_require_teacher(api_context):
    from src.core.security import get_current_user
    from src.main import app

    app.dependency_overrides.pop(get_current_user, None)
    client = api_context["client"]
    assert (await client.get("/api/v1/topics/graph")).status_code == 200
    assert (await client.get("/api/v1/topics/periods")).status_code == 200
    assert (await client.get("/api/v1/topics/relations")).status_code == 200
    assert (await client.get("/api/v1/topics")).status_code == 200
    missing_topic = await client.get("/api/v1/topics/00000000-0000-0000-0000-000000000000")
    assert missing_topic.status_code == 404
    denied_write = await client.post("/api/v1/topics/periods", json={
        "name": "Unauthorized", "slug": "unauthorized", "start_year": 1945, "end_year": 1954,
    })
    assert denied_write.status_code == 401
