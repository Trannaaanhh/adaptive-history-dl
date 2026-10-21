import uuid

from redis import Redis

from src.core.config import settings
from src.core.graph_cache import GRAPH_CACHE_PREFIX, GRAPH_CACHE_TTL_SECONDS


def warm_graph(api):
    response = api.get("/api/v1/topics/graph")
    assert response.status_code == 200
    key = f"{GRAPH_CACHE_PREFIX}all"
    return key


def test_graph_contract_ids_fields_and_cache(api):
    response = api.get("/api/v1/topics/graph")
    assert response.status_code == 200
    body = response.json()
    assert len(body["nodes"]) == 16
    assert len(body["edges"]) == 15
    assert all(set(node) == {"id", "code", "title", "period_id", "coordinate_x", "coordinate_y"} for node in body["nodes"])
    assert all(set(edge) == {"id", "source", "target", "relation_type", "min_mastery_required", "description"} for edge in body["edges"])

    with Redis.from_url(settings.REDIS_URL) as redis:
        key = f"{GRAPH_CACHE_PREFIX}all"
        assert redis.exists(key)
        ttl = redis.ttl(key)
        assert 0 < ttl <= GRAPH_CACHE_TTL_SECONDS

    for node in body["nodes"]:
        topic = api.get(f"/api/v1/topics/{node['id']}")
        assert topic.status_code == 200
        assert topic.json()["id"] == node["id"]
    for edge in body["edges"]:
        assert edge["source"] in {node["id"] for node in body["nodes"]}
        assert edge["target"] in {node["id"] for node in body["nodes"]}


def test_period_and_topic_crud_position_and_cache_invalidation(api, principals, graph_cleanup):
    suffix = graph_cleanup
    period = make_period(api, principals, suffix)
    with Redis.from_url(settings.REDIS_URL) as redis:
        assert not redis.exists(f"{GRAPH_CACHE_PREFIX}all")

    assert api.get("/api/v1/topics/graph").status_code == 200
    topic = make_topic(api, principals, suffix, period["id"], "A")
    topic_id = topic["id"]
    with Redis.from_url(settings.REDIS_URL) as redis:
        assert not redis.exists(f"{GRAPH_CACHE_PREFIX}all")

    graph = api.get("/api/v1/topics/graph").json()
    assert topic_id in {node["id"] for node in graph["nodes"]}
    assert {"id", "code", "title", "period_id", "coordinate_x", "coordinate_y"} == set(next(node for node in graph["nodes"] if node["id"] == topic_id))

    position = api.patch(f"/api/v1/topics/{topic_id}/position", headers=principals["teacher"], json={"coordinate_x": 123.5, "coordinate_y": 456.25})
    assert position.status_code == 200, position.text
    assert position.json()["id"] == topic_id
    assert position.json()["coordinate_x"] == 123.5
    with Redis.from_url(settings.REDIS_URL) as redis:
        assert not redis.exists(f"{GRAPH_CACHE_PREFIX}all")

    update = api.put(f"/api/v1/topics/{topic_id}", headers=principals["teacher"], json={
        "code": topic["code"], "title": "Updated test topic", "period_id": period["id"],
        "summary": "Updated summary", "content_markdown": "Updated markdown", "coordinate_x": 123.5, "coordinate_y": 456.25,
    })
    assert update.status_code == 200, update.text
    assert update.json()["id"] == topic_id
    assert update.json()["title"] == "Updated test topic"
    assert api.delete(f"/api/v1/topics/{topic_id}", headers=principals["teacher"]).status_code == 204

    changed_period = api.put(f"/api/v1/topics/periods/{period['id']}", headers=principals["teacher"], json={
        "name": "Updated period", "slug": period["slug"], "start_year": 2000, "end_year": 2005,
    })
    assert changed_period.status_code == 200, changed_period.text
    assert changed_period.json()["id"] == period["id"]
    assert api.delete(f"/api/v1/topics/periods/{period['id']}", headers=principals["teacher"]).status_code == 204


def test_teacher_relation_crud_duplicates_cycle_and_cache(api, principals, graph_cleanup):
    period = make_period(api, principals, graph_cleanup)
    a = make_topic(api, principals, graph_cleanup, period["id"], "A")
    b = make_topic(api, principals, graph_cleanup, period["id"], "B")
    c = make_topic(api, principals, graph_cleanup, period["id"], "C")
    def create(source, target, relation_type="PREREQUISITE", mastery=0.6):
        return api.post("/api/v1/topics/relations", headers=principals["teacher"], json={
            "source": source, "target": target, "relation_type": relation_type,
            "min_mastery_required": mastery, "description": "pytest edge",
        })

    first = create(a["id"], b["id"])
    assert first.status_code == 201, first.text
    edge_id = first.json()["id"]
    assert first.json()["source"] == a["id"] and first.json()["target"] == b["id"]
    duplicate = create(a["id"], b["id"])
    assert duplicate.status_code == 409
    assert create(a["id"], a["id"]).status_code == 422
    second = create(b["id"], c["id"])
    assert second.status_code == 201
    assert create(c["id"], a["id"]).status_code == 422
    assert create(a["id"], c["id"], mastery=1.01).status_code == 422
    assert create(a["id"], c["id"], relation_type="LEADS_TO").status_code == 422

    cycle_update = api.put(f"/api/v1/topics/relations/{second.json()['id']}", headers=principals["teacher"], json={
        "source": c["id"], "target": a["id"], "relation_type": "CAUSAL", "min_mastery_required": 0.6,
    })
    assert cycle_update.status_code == 422
    valid_update = api.put(f"/api/v1/topics/relations/{edge_id}", headers=principals["teacher"], json={
        "source": a["id"], "target": b["id"], "relation_type": "PREREQUISITE", "min_mastery_required": 0.7,
    })
    assert valid_update.status_code == 200, valid_update.text
    assert api.delete(f"/api/v1/topics/relations/{edge_id}", headers=principals["teacher"]).status_code == 204


def test_validation_unique_and_forbidden_writes(api, principals, graph_cleanup):
    suffix = graph_cleanup
    invalid_period = api.post("/api/v1/topics/periods", headers=principals["teacher"], json={
        "name": "Bad dates", "slug": f"pytest-{suffix}-bad", "start_year": 2005, "end_year": 2000,
    })
    assert invalid_period.status_code == 422

    period = make_period(api, principals, suffix)
    duplicate_period = api.post("/api/v1/topics/periods", headers=principals["teacher"], json={
        "name": "Duplicate", "slug": period["slug"], "start_year": 2000, "end_year": 2005,
    })
    assert duplicate_period.status_code == 409
    topic = make_topic(api, principals, suffix, period["id"], "UNIQUE")
    duplicate_topic = api.post("/api/v1/topics", headers=principals["teacher"], json={
        "code": topic["code"], "title": "Duplicate", "period_id": period["id"], "summary": "Duplicate summary",
    })
    assert duplicate_topic.status_code == 409

    student = principals["student"]
    write_requests = [
        api.post("/api/v1/topics/periods", headers=student, json={"name": "x", "slug": "x", "start_year": 1, "end_year": 2}),
        api.put(f"/api/v1/topics/periods/{period['id']}", headers=student, json={"name": "x", "slug": "x", "start_year": 1, "end_year": 2}),
        api.delete(f"/api/v1/topics/periods/{period['id']}", headers=student),
        api.post("/api/v1/topics", headers=student, json={"code": "x", "title": "x", "period_id": period["id"], "summary": "x"}),
        api.put(f"/api/v1/topics/{topic['id']}", headers=student, json={"code": topic["code"], "title": "x", "period_id": period["id"], "summary": "x"}),
        api.patch(f"/api/v1/topics/{topic['id']}/position", headers=student, json={"coordinate_x": 1, "coordinate_y": 2}),
        api.delete(f"/api/v1/topics/{topic['id']}", headers=student),
        api.post("/api/v1/topics/relations", headers=student, json={"source": topic["id"], "target": topic["id"], "relation_type": "PREREQUISITE"}),
        api.put("/api/v1/topics/relations/missing", headers=student, json={"source": topic["id"], "target": topic["id"], "relation_type": "PREREQUISITE"}),
        api.delete("/api/v1/topics/relations/missing", headers=student),
    ]
    assert [response.status_code for response in write_requests] == [403] * len(write_requests)


def test_deletes_blocked_by_topic_relation_or_question(api, principals, graph_cleanup):
    period = make_period(api, principals, graph_cleanup)
    a = make_topic(api, principals, graph_cleanup, period["id"], "DEP_A")
    b = make_topic(api, principals, graph_cleanup, period["id"], "DEP_B")
    assert api.delete(f"/api/v1/topics/periods/{period['id']}", headers=principals["teacher"]).status_code == 409
    edge = api.post("/api/v1/topics/relations", headers=principals["teacher"], json={
        "source": a["id"], "target": b["id"], "relation_type": "PREREQUISITE",
    })
    assert edge.status_code == 201, edge.text
    assert api.delete(f"/api/v1/topics/{a['id']}", headers=principals["teacher"]).status_code == 409
    assert api.delete(f"/api/v1/topics/relations/{edge.json()['id']}", headers=principals["teacher"]).status_code == 204

    # A question is also a protected dependency and must not be cascaded away.
    from conftest import insert_question_for_topic
    insert_question_for_topic(a["id"])
    assert api.delete(f"/api/v1/topics/{a['id']}", headers=principals["teacher"]).status_code == 409


def test_missing_resources_return_404(api, principals):
    missing = f"missing-{uuid.uuid4()}"
    assert api.get(f"/api/v1/topics/{missing}").status_code == 404
    assert api.put(f"/api/v1/topics/{missing}", headers=principals["teacher"], json={
        "code": "MISSING", "title": "Missing", "period_id": missing, "summary": "Missing",
    }).status_code == 404
    assert api.patch(f"/api/v1/topics/{missing}/position", headers=principals["teacher"], json={"coordinate_x": 1, "coordinate_y": 2}).status_code == 404
    assert api.delete(f"/api/v1/topics/{missing}", headers=principals["teacher"]).status_code == 404
    assert api.put(f"/api/v1/topics/periods/{missing}", headers=principals["teacher"], json={
        "name": "Missing", "slug": "missing", "start_year": 1, "end_year": 2,
    }).status_code == 404
    assert api.delete(f"/api/v1/topics/periods/{missing}", headers=principals["teacher"]).status_code == 404
    assert api.put(f"/api/v1/topics/relations/{missing}", headers=principals["teacher"], json={
        "source": missing, "target": missing, "relation_type": "PREREQUISITE",
    }).status_code == 404
    assert api.delete(f"/api/v1/topics/relations/{missing}", headers=principals["teacher"]).status_code == 404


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
