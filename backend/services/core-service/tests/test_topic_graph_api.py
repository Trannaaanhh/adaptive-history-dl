from uuid import uuid4

import pytest

from src.models.curriculum_graph import CurriculumTopicRelation

PREFIX = "/api/v1"


async def make_topic(client, headers, code):
    result = await client.post(
        f"{PREFIX}/topics",
        headers=headers["TEACHER"],
        json={"code": code, "title": f"Topic {code}"},
    )
    assert result.status_code == 201, result.text
    return result.json()


async def make_edge(client, headers, source, target):
    result = await client.post(
        f"{PREFIX}/topics/relations",
        headers=headers["TEACHER"],
        json={"source_topic_id": source["id"], "target_topic_id": target["id"]},
    )
    assert result.status_code == 201, result.text
    return result.json()


async def test_graph_contains_curriculum_topics_and_public_edge_contract(api):
    client, headers, _, _ = api
    first, second = [await make_topic(client, headers, code) for code in ("GRAPH_A", "GRAPH_B")]
    chapter_result = await client.post(
        f"{PREFIX}/chapters",
        headers=headers["TEACHER"],
        json={"topic_id": first["id"], "code": "GRAPH_CH", "title": "Chapter"},
    )
    assert chapter_result.status_code == 201
    lesson_result = await client.post(
        f"{PREFIX}/lessons",
        headers=headers["TEACHER"],
        json={"chapter_id": chapter_result.json()["id"], "code": "GRAPH_LE", "title": "Lesson", "summary": "Summary"},
    )
    assert lesson_result.status_code == 201
    edge = await make_edge(client, headers, first, second)

    result = await client.get(f"{PREFIX}/topics/graph", headers=headers["STUDENT"])
    assert result.status_code == 200
    payload = result.json()
    assert {node["id"] for node in payload["nodes"]} == {first["id"], second["id"]}
    assert all(set(node) == {"id", "code", "title", "coordinate_x", "coordinate_y"} for node in payload["nodes"])
    assert all(node["id"] not in {chapter_result.json()["id"], lesson_result.json()["id"]} for node in payload["nodes"])
    assert payload["edges"] == [{
        "id": edge["id"],
        "source": first["id"],
        "target": second["id"],
        "relation_type": "PREREQUISITE",
    }]
    assert (await client.get(f"{PREFIX}/topics/graph")).status_code == 401


async def test_relation_crud_validation_and_authorization(api):
    client, headers, _, _ = api
    first, second, third = [await make_topic(client, headers, code) for code in ("REL_A", "REL_B", "REL_C")]
    endpoint = f"{PREFIX}/topics/relations"
    payload = {"source_topic_id": first["id"], "target_topic_id": second["id"]}

    assert (await client.post(endpoint, json=payload, headers=headers["STUDENT"])).status_code == 403
    assert (await client.post(endpoint, json={**payload, "source_topic_id": str(uuid4())}, headers=headers["TEACHER"])).status_code == 404
    assert (await client.post(endpoint, json={**payload, "target_topic_id": str(uuid4())}, headers=headers["TEACHER"])).status_code == 404
    assert (await client.post(endpoint, json={**payload, "target_topic_id": first["id"]}, headers=headers["TEACHER"])).status_code == 422
    assert (await client.post(endpoint, json={**payload, "relation_type": "CAUSAL"}, headers=headers["TEACHER"])).status_code == 422

    created = await client.post(endpoint, json=payload, headers=headers["TEACHER"])
    assert created.status_code == 201
    edge = created.json()
    assert edge["source"] == first["id"]
    assert edge["target"] == second["id"]
    assert edge["relation_type"] == "PREREQUISITE"
    assert (await client.post(endpoint, json=payload, headers=headers["TEACHER"])).status_code == 409

    listed = await client.get(endpoint, headers=headers["STUDENT"])
    assert listed.status_code == 200
    assert listed.json() == [edge]
    updated = await client.patch(
        f"{endpoint}/{edge['id']}",
        json={"target_topic_id": third["id"]},
        headers=headers["TEACHER"],
    )
    assert updated.status_code == 200
    assert updated.json()["source"] == first["id"]
    assert updated.json()["target"] == third["id"]
    assert (await client.patch(f"{endpoint}/{uuid4()}", json={"source_topic_id": first["id"]}, headers=headers["TEACHER"])).status_code == 404
    assert (await client.delete(f"{endpoint}/{uuid4()}", headers=headers["TEACHER"])).status_code == 404
    assert (await client.delete(f"{endpoint}/{edge['id']}", headers=headers["STUDENT"])).status_code == 403
    deleted = await client.delete(f"{endpoint}/{edge['id']}", headers=headers["TEACHER"])
    assert deleted.status_code == 204
    assert deleted.content == b""


async def test_dag_create_long_chain_and_update_cycle_detection(api):
    client, headers, _, _ = api
    topics = [await make_topic(client, headers, f"DAG_{index}") for index in range(4)]
    a, b, c, d = topics
    ab = await make_edge(client, headers, a, b)
    await make_edge(client, headers, b, c)
    await make_edge(client, headers, c, d)

    cycle = await client.post(
        f"{PREFIX}/topics/relations",
        json={"source_topic_id": c["id"], "target_topic_id": a["id"]},
        headers=headers["TEACHER"],
    )
    assert cycle.status_code == 422
    assert cycle.json()["detail"] == "This prerequisite relation would create a cycle in the graph"

    update_cycle = await client.patch(
        f"{PREFIX}/topics/relations/{ab['id']}",
        json={"source_topic_id": c["id"], "target_topic_id": b["id"]},
        headers=headers["TEACHER"],
    )
    assert update_cycle.status_code == 422


async def test_topic_position_updates_graph_and_topic_delete_checks_relations(api):
    client, headers, _, _ = api
    first, second = [await make_topic(client, headers, code) for code in ("POS_A", "POS_B")]
    path = f"{PREFIX}/topics/{first['id']}/position"
    position = {"coordinate_x": 123.4, "coordinate_y": 456.7}

    assert (await client.patch(path, json=position, headers=headers["STUDENT"])).status_code == 403
    assert (await client.patch(f"{PREFIX}/topics/{uuid4()}/position", json=position, headers=headers["TEACHER"])).status_code == 404
    assert (await client.patch(path, json={**position, "coordinate_x": "NaN"}, headers=headers["TEACHER"])).status_code == 422
    result = await client.patch(path, json=position, headers=headers["TEACHER"])
    assert result.status_code == 200
    assert result.json() == {
        "id": first["id"],
        "code": first["code"],
        "title": first["title"],
        "coordinate_x": 123.4,
        "coordinate_y": 456.7,
    }

    await make_edge(client, headers, first, second)
    graph = await client.get(f"{PREFIX}/topics/graph", headers=headers["STUDENT"])
    moved_node = next(node for node in graph.json()["nodes"] if node["id"] == first["id"])
    assert moved_node["coordinate_x"] == 123.4
    assert moved_node["coordinate_y"] == 456.7
    deleted = await client.delete(f"{PREFIX}/topics/{first['id']}", headers=headers["TEACHER"])
    assert deleted.status_code == 409
    assert deleted.json()["detail"] == "Cannot delete Topic: graph relations still reference it"

    relation = graph.json()["edges"][0]
    assert (await client.delete(f"{PREFIX}/topics/relations/{relation['id']}", headers=headers["TEACHER"])).status_code == 204
    assert (await client.delete(f"{PREFIX}/topics/{first['id']}", headers=headers["TEACHER"])).status_code == 204
