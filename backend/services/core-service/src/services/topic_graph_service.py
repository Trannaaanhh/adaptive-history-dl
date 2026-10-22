from collections import defaultdict, deque
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.curriculum import Topic
from src.models.curriculum_graph import CurriculumTopicRelation
from src.services.crud import ServiceError


class TopicGraphService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def graph(self):
        nodes = (await self.db.execute(
            select(Topic).order_by(Topic.order_index, Topic.code, Topic.id)
        )).scalars().all()
        edges = (await self.db.execute(
            select(CurriculumTopicRelation).order_by(CurriculumTopicRelation.id)
        )).scalars().all()
        return nodes, edges

    async def list_relations(self):
        return (await self.db.execute(
            select(CurriculumTopicRelation).order_by(CurriculumTopicRelation.id)
        )).scalars().all()

    async def _validate_topics(self, source_id: UUID, target_id: UUID):
        if await self.db.get(Topic, source_id) is None:
            raise ServiceError(404, "Source Topic not found")
        if await self.db.get(Topic, target_id) is None:
            raise ServiceError(404, "Target Topic not found")
        if source_id == target_id:
            raise ServiceError(422, "A Topic cannot be a prerequisite of itself")

    async def _check_duplicate(self, source_id: UUID, target_id: UUID, exclude_id: UUID | None = None):
        query = select(CurriculumTopicRelation.id).where(
            CurriculumTopicRelation.source_topic_id == source_id,
            CurriculumTopicRelation.target_topic_id == target_id,
        )
        if exclude_id is not None:
            query = query.where(CurriculumTopicRelation.id != exclude_id)
        if (await self.db.execute(query.limit(1))).first():
            raise ServiceError(409, "This prerequisite relation already exists")

    async def _check_no_cycle(
        self,
        source_id: UUID,
        target_id: UUID,
        exclude_id: UUID | None = None,
    ):
        relations = (await self.db.execute(select(CurriculumTopicRelation))).scalars().all()
        adjacency = defaultdict(list)
        for relation in relations:
            if exclude_id is not None and relation.id == exclude_id:
                continue
            adjacency[relation.source_topic_id].append(relation.target_topic_id)

        # Adding source -> target forms a cycle exactly when target can already
        # reach source in the current graph.
        pending = deque([target_id])
        visited = {target_id}
        while pending:
            node_id = pending.popleft()
            if node_id == source_id:
                raise ServiceError(422, "This prerequisite relation would create a cycle in the graph")
            for next_id in adjacency[node_id]:
                if next_id not in visited:
                    visited.add(next_id)
                    pending.append(next_id)

    async def _commit(self):
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            state = getattr(exc.orig, "sqlstate", None) or getattr(exc.orig, "pgcode", None)
            sqlite_name = getattr(exc.orig, "sqlite_errorname", None)
            if state == "23505" or sqlite_name == "SQLITE_CONSTRAINT_UNIQUE":
                raise ServiceError(409, "This prerequisite relation already exists") from exc
            if state == "23503" or sqlite_name == "SQLITE_CONSTRAINT_FOREIGNKEY":
                raise ServiceError(404, "Source or target Topic not found") from exc
            if state == "23514" or sqlite_name == "SQLITE_CONSTRAINT_CHECK":
                raise ServiceError(422, "The prerequisite relation is invalid") from exc
            raise

    async def create_relation(self, payload):
        source_id = payload.source_topic_id
        target_id = payload.target_topic_id
        await self._validate_topics(source_id, target_id)
        await self._check_duplicate(source_id, target_id)
        await self._check_no_cycle(source_id, target_id)
        relation = CurriculumTopicRelation(
            source_topic_id=source_id,
            target_topic_id=target_id,
            relation_type="PREREQUISITE",
        )
        self.db.add(relation)
        await self._commit()
        await self.db.refresh(relation)
        return relation

    async def update_relation(self, relation_id: UUID, payload):
        relation = await self.db.get(CurriculumTopicRelation, relation_id)
        if relation is None:
            raise ServiceError(404, "Relation not found")
        changes = payload.model_dump(exclude_unset=True)
        source_id = changes.get("source_topic_id", relation.source_topic_id)
        target_id = changes.get("target_topic_id", relation.target_topic_id)
        await self._validate_topics(source_id, target_id)
        await self._check_duplicate(source_id, target_id, exclude_id=relation.id)
        await self._check_no_cycle(source_id, target_id, exclude_id=relation.id)
        relation.source_topic_id = source_id
        relation.target_topic_id = target_id
        await self._commit()
        await self.db.refresh(relation)
        return relation

    async def delete_relation(self, relation_id: UUID):
        relation = await self.db.get(CurriculumTopicRelation, relation_id)
        if relation is None:
            raise ServiceError(404, "Relation not found")
        await self.db.delete(relation)
        await self._commit()

    async def update_position(self, topic_id: UUID, coordinate_x: float, coordinate_y: float):
        topic = await self.db.get(Topic, topic_id)
        if topic is None:
            raise ServiceError(404, "Topic not found")
        topic.coordinate_x = coordinate_x
        topic.coordinate_y = coordinate_y
        await self.db.commit()
        await self.db.refresh(topic)
        return topic
