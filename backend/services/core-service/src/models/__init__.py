"""
Package models chứa toàn bộ các SQLAlchemy ORM Entities được phân vùng theo Domain Module:
- user: Quản lý người dùng, lớp học, mã OTP, token
- knowledge: Cây tri thức lịch sử, các thời kỳ và quan hệ liên kết
- question: Ngân hàng câu hỏi trắc nghiệm, tham số IRT
- assessment: Phiên thi thích ứng CAT, lịch sử tương tác, độ thuần thục
- artifact: Hiện vật 3D, nhân vật nhập vai lịch sử
- assignment: Giao bài tập, sổ tay học tập, gói ôn tập 3 phút
- safety: Luật an toàn dữ liệu lịch sử (Guardrails), nhật ký kiểm toán hệ thống
"""

from src.models.user import (
    User,
    UserVerificationCode,
    UserRefreshToken,
    Classroom,
    ClassroomStudent
)

from src.models.knowledge import (
    HistoricalPeriod,
    HistoricalTopic,
    TopicRelation
)

from src.models.question import (
    Question,
    QuestionOption
)

from src.models.assessment import (
    CATSession,
    UserInteraction,
    StudentTopicMastery
)

from src.models.artifact import (
    HistoricalArtifact,
    HistoricalPersona
)

from src.models.assignment import (
    LearningAssignment,
    AssignmentTarget,
    StudentNotebookNote,
    RemedialPackage
)

from src.models.safety import (
    ContentSafetyRule,
    SystemAuditLog
)
from src.models.encoding import ConceptIndex, InteractionEncodingState

__all__ = [
    # User & Classroom
    "User",
    "UserVerificationCode",
    "UserRefreshToken",
    "Classroom",
    "ClassroomStudent",
    # Knowledge Graph
    "HistoricalPeriod",
    "HistoricalTopic",
    "TopicRelation",
    # Questions
    "Question",
    "QuestionOption",
    # Assessment & CAT
    "CATSession",
    "UserInteraction",
    "StudentTopicMastery",
    # Artifacts & Personas
    "HistoricalArtifact",
    "HistoricalPersona",
    # Assignments & Notes
    "LearningAssignment",
    "AssignmentTarget",
    "StudentNotebookNote",
    "RemedialPackage",
    # Safety & Audit
    "ContentSafetyRule",
    "SystemAuditLog",
]

from src.models.school import TeacherRoleRequest, ClassJoinRequest, StaffAssignment, ParentLink, ParentLinkPin, LinkAttempt, SchoolNotice, PeerReview
from src.models.notification import Notification
from src.models.lesson_plans import LessonPlan, LessonPlanVersion

__all__ += ['LessonPlan', 'LessonPlanVersion']
from src.models.slide_decks import SlideDeck, SlideDeckVersion
from src.models.teaching_rooms import TeachingRoom, RoomParticipant, RoomAnswer
from src.models.teaching_schedule import TeachingSlot, ScheduleRequest, TeachingHoliday
