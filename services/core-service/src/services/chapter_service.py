from src.models.curriculum import Chapter, Lesson, Topic
from src.services.crud import CurriculumService


class ChapterService(CurriculumService):
    model = Chapter
    parent_model = Topic
    parent_field = "topic_id"
    child_model = Lesson
    child_field = "chapter_id"
