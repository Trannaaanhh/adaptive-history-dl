from sqlalchemy import select

from src.models.curriculum import Chapter, Topic
from src.models.curriculum_graph import CurriculumTopicRelation
from src.services.crud import CurriculumService, ServiceError


class TopicService(CurriculumService):
    model = Topic
    child_model = Chapter
    child_field = "topic_id"

    async def delete(self, item_id):
        topic = await self.get(item_id)
        relation = select(CurriculumTopicRelation.id).where(
            (CurriculumTopicRelation.source_topic_id == topic.id)
            | (CurriculumTopicRelation.target_topic_id == topic.id)
        ).limit(1)
        if (await self.db.execute(relation)).first():
            raise ServiceError(409, "Cannot delete Topic: graph relations still reference it")
        await super().delete(item_id)
