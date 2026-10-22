"""
File tương thích ngược (Backward Compatibility):
Re-export toàn bộ models từ package `src.models` đã được chia tách thành các module phân vùng:
- src.models.user
- src.models.knowledge
- src.models.question
- src.models.assessment
- src.models.artifact
- src.models.assignment
- src.models.safety
"""

from src.models import (
    User,
    UserVerificationCode,
    UserRefreshToken,
    Classroom,
    ClassroomStudent,
    HistoricalPeriod,
    HistoricalTopic,
    TopicRelation,
    Question,
    QuestionOption,
    CATSession,
    UserInteraction,
    StudentTopicMastery,
    HistoricalArtifact,
    HistoricalPersona,
    LearningAssignment,
    AssignmentTarget,
    StudentNotebookNote,
    RemedialPackage,
    ContentSafetyRule,
    SystemAuditLog,
)

__all__ = [
    "User",
    "UserVerificationCode",
    "UserRefreshToken",
    "Classroom",
    "ClassroomStudent",
    "HistoricalPeriod",
    "HistoricalTopic",
    "TopicRelation",
    "Question",
    "QuestionOption",
    "CATSession",
    "UserInteraction",
    "StudentTopicMastery",
    "HistoricalArtifact",
    "HistoricalPersona",
    "LearningAssignment",
    "AssignmentTarget",
    "StudentNotebookNote",
    "RemedialPackage",
    "ContentSafetyRule",
    "SystemAuditLog",
]
