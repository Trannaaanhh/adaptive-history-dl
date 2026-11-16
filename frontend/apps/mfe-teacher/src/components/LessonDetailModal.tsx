import React, { useEffect } from 'react';
import type { Chapter, LessonDetail, Topic } from '@adaptive-history/shared-types';

interface LessonDetailModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  lesson: LessonDetail | null;
  topic: Topic | null;
  chapter: Chapter | null;
  canEdit: boolean;
  onClose: () => void;
  onEditLesson: (lesson: LessonDetail) => void;
}

export const LessonDetailModal: React.FC<LessonDetailModalProps> = ({
  isOpen,
  isLoading,
  error,
  lesson,
  topic,
  chapter,
  canEdit,
  onClose,
  onEditLesson,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="hist-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="hist-modal hist-modal--wide">
        <div className="hist-modal__header">
          <div className="hist-modal__pill" id="lesson-detail-modal-title">
            Chi tiết bài học
          </div>
          <button
            type="button"
            className="hist-modal__close"
            onClick={onClose}
            aria-label="Đóng chi tiết bài học"
          >
            Đóng
          </button>
        </div>

        {isLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="hist-skeleton" />
            <div className="hist-skeleton" style={{ height: 120 }} />
            <div className="hist-skeleton" style={{ height: 180 }} />
          </div>
        )}

        {!isLoading && error && (
          <div className="hist-notice hist-notice--error" role="alert">
            {error}
          </div>
        )}

        {!isLoading && !error && lesson && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="hist-breadcrumb">
                {topic ? `${topic.title}` : 'Chủ đề'} / {chapter ? `${chapter.title}` : 'Chương'}
              </div>
              <h2
                style={{
                  fontSize: 'clamp(24px, 2.2vw, 34px)',
                  fontWeight: 700,
                  color: 'var(--hist-red)',
                  lineHeight: 1.3,
                }}
              >
                {lesson.title}
              </h2>
              <div style={{ fontSize: 19, color: 'var(--hist-muted)' }}>
                {[
                  lesson.event_date ? `Mốc thời gian: ${lesson.event_date}` : null,
                  lesson.location ? `Địa danh: ${lesson.location}` : null,
                  topic ? `Chủ đề: ${topic.title}` : null,
                ]
                  .filter(Boolean)
                  .join(' • ') || 'Chưa cập nhật mốc thời gian & địa danh'}
              </div>
            </div>

            <div className="hist-chip-row">
              <span className="hist-chip hist-chip--red">Mã: {lesson.code}</span>
              <span className="hist-chip hist-chip--amber">
                Thứ tự: #{lesson.order_index}
              </span>
              {lesson.event_date && (
                <span className="hist-chip hist-chip--gray">
                  Niên đại: {lesson.event_date}
                </span>
              )}
              {lesson.location && (
                <span className="hist-chip hist-chip--gray">
                  Địa danh: {lesson.location}
                </span>
              )}
            </div>

            <div className="hist-detail-box">
              <div className="hist-label">Tóm tắt bài học</div>
              <p style={{ fontSize: 20, lineHeight: 1.55, color: 'var(--hist-ink)' }}>
                {lesson.summary}
              </p>
            </div>

            <div className="hist-detail-box">
              <div className="hist-label">Nội dung bài học (Markdown)</div>
              {lesson.content_markdown ? (
                <div className="hist-detail-markdown">{lesson.content_markdown}</div>
              ) : (
                <p className="hist-footnote">
                  Chưa có nội dung chi tiết (content_markdown) cho bài học này.
                </p>
              )}
            </div>

            <div className="hist-btn-row" style={{ justifyContent: 'flex-end' }}>
              {canEdit && (
                <button
                  type="button"
                  className="hist-btn hist-btn--primary"
                  onClick={() => {
                    onClose();
                    onEditLesson(lesson);
                  }}
                >
                  Chuyển sang sửa bài học
                </button>
              )}
              <button
                type="button"
                className="hist-btn hist-btn--outline"
                onClick={onClose}
              >
                Đóng
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
