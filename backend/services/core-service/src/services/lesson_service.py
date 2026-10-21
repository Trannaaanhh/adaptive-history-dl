from src.models.curriculum import Chapter, Lesson
from src.services.crud import CurriculumService


class LessonService(CurriculumService):
    model = Lesson
    parent_model = Chapter
    parent_field = "chapter_id"
