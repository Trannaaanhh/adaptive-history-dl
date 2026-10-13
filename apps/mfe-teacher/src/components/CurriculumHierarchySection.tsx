import React from 'react';
import type { Chapter, Lesson, Topic } from '@adaptive-history/shared-types';

interface CurriculumHierarchySectionProps {
  topics: Topic[];
  selectedTopicId: string;
  selectedTopic: Topic | null;
  chapters: Chapter[];
  selectedChapterId: string;
  selectedChapter: Chapter | null;
  lessons: Lesson[];
  activeLessonId: string | null;
  isTeacher: boolean;
  isLoadingTopics: boolean;
  isLoadingChapters: boolean;
  isLoadingLessons: boolean;
  onSelectTopic: (topicId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onCreateTopicClick: () => void;
  onEditTopicClick: (topic: Topic) => void;
  onDeleteTopicClick: (topic: Topic) => void;
  onCreateChapterClick: () => void;
  onEditChapterClick: (chapter: Chapter) => void;
  onDeleteChapterClick: (chapter: Chapter) => void;
  onCreateLessonClick: () => void;
  onEditLessonClick: (lesson: Lesson) => void;
  onDeleteLessonClick: (lesson: Lesson) => void;
  onViewLessonClick: (lesson: Lesson) => void;
}

export const CurriculumHierarchySection: React.FC<CurriculumHierarchySectionProps> = ({
  topics,
  selectedTopicId,
  selectedTopic,
  chapters,
  selectedChapterId,
  selectedChapter,
  lessons,
  activeLessonId,
  isTeacher,
  isLoadingTopics,
  isLoadingChapters,
  isLoadingLessons,
  onSelectTopic,
  onSelectChapter,
  onCreateTopicClick,
  onEditTopicClick,
  onDeleteTopicClick,
  onCreateChapterClick,
  onEditChapterClick,
  onDeleteChapterClick,
  onCreateLessonClick,
  onEditLessonClick,
  onDeleteLessonClick,
  onViewLessonClick,
}) => {
  return (
    <section className="hist-section" aria-labelledby="hierarchy-section-heading">
      <div className="hist-section__pill">
        <h2 className="hist-section__pill-text" id="hierarchy-section-heading">
          CHỦ ĐỀ, CHƯƠNG &amp; BÀI HỌC
        </h2>
      </div>

      <div className="hist-section__card">
        {/* ROW 1 — Context selector (Topic -> Chapter) */}
        <div className="hist-grid-2">
          <div className="hist-field">
            <label className="hist-label" htmlFor="topic-selector">
              Chủ đề đang chọn
            </label>
            <select
              id="topic-selector"
              className="hist-select"
              value={selectedTopicId}
              disabled={isLoadingTopics || topics.length === 0}
              onChange={(e) => onSelectTopic(e.target.value)}
            >
              {isLoadingTopics ? (
                <option value="">Đang tải danh sách chủ đề...</option>
              ) : topics.length === 0 ? (
                <option value="">-- Chưa có chủ đề --</option>
              ) : (
                <>
                  <option value="">-- Chọn chủ đề lịch sử --</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.code} • {topic.title}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div className="hist-field">
            <label className="hist-label" htmlFor="chapter-selector">
              Chương đang chọn
            </label>
            <select
              id="chapter-selector"
              className="hist-select"
              value={selectedChapterId}
              disabled={!selectedTopicId || isLoadingChapters || chapters.length === 0}
              onChange={(e) => onSelectChapter(e.target.value)}
            >
              {!selectedTopicId ? (
                <option value="">-- Vui lòng chọn chủ đề trước --</option>
              ) : isLoadingChapters ? (
                <option value="">Đang tải danh sách chương...</option>
              ) : chapters.length === 0 ? (
                <option value="">-- Chủ đề này chưa có chương --</option>
              ) : (
                <>
                  <option value="">-- Chọn chương --</option>
                  {chapters.map((chapter) => (
                    <option key={chapter.id} value={chapter.id}>
                      {chapter.code} • {chapter.title}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>
        </div>

        {/* ROW 2 — Primary actions (+ Chủ đề, + Chương, + Bài học) & Context Edit/Delete */}
        <div className="hist-btn-row">
          <button
            type="button"
            className="hist-btn hist-btn--outline"
            disabled={!isTeacher}
            onClick={onCreateTopicClick}
          >
            + Chủ đề
          </button>

          <button
            type="button"
            className="hist-btn hist-btn--outline"
            disabled={!isTeacher || !selectedTopicId}
            onClick={onCreateChapterClick}
          >
            + Chương
          </button>

          <button
            type="button"
            className="hist-btn hist-btn--primary"
            disabled={!isTeacher || !selectedChapterId}
            onClick={onCreateLessonClick}
          >
            + Bài học
          </button>

          {selectedTopic && (
            <>
              <button
                type="button"
                className="hist-btn hist-btn--outline hist-btn--sm"
                disabled={!isTeacher}
                onClick={() => onEditTopicClick(selectedTopic)}
              >
                Sửa chủ đề
              </button>
              <button
                type="button"
                className="hist-btn hist-btn--outline hist-btn--sm"
                disabled={!isTeacher}
                onClick={() => onDeleteTopicClick(selectedTopic)}
              >
                Xóa chủ đề
              </button>
            </>
          )}

          {selectedChapter && (
            <>
              <button
                type="button"
                className="hist-btn hist-btn--outline hist-btn--sm"
                disabled={!isTeacher}
                onClick={() => onEditChapterClick(selectedChapter)}
              >
                Sửa chương
              </button>
              <button
                type="button"
                className="hist-btn hist-btn--outline hist-btn--sm"
                disabled={!isTeacher}
                onClick={() => onDeleteChapterClick(selectedChapter)}
              >
                Xóa chương
              </button>
            </>
          )}
        </div>

        {/* ROW 3 — Context chips */}
        <div className="hist-chip-row" aria-live="polite">
          <span className="hist-chip hist-chip--red">
            Chủ đề: {selectedTopic ? selectedTopic.title : 'Chưa chọn'}
          </span>
          <span className="hist-chip hist-chip--amber">
            Chương: {selectedChapter ? selectedChapter.title : 'Chưa chọn'}
          </span>
          <span className="hist-chip hist-chip--gray">
            {selectedChapter ? `${lessons.length} bài học` : '0 bài học'}
          </span>
        </div>

        {/* ROW 4 — Lesson Table or Empty / Loading States */}
        {isLoadingTopics ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-busy="true">
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
          </div>
        ) : topics.length === 0 ? (
          <div className="hist-empty-state">
            <div className="hist-empty-state__title">Chưa có chủ đề.</div>
            <p className="hist-empty-state__desc">
              Hệ thống chưa có chủ đề lịch sử nào. Hãy khởi tạo chủ đề đầu tiên để bắt đầu biên soạn chương và bài học.
            </p>
            <button
              type="button"
              className="hist-btn hist-btn--primary"
              disabled={!isTeacher}
              onClick={onCreateTopicClick}
            >
              Tạo chủ đề đầu tiên
            </button>
          </div>
        ) : !selectedTopic ? (
          <div className="hist-empty-state">
            <div className="hist-empty-state__title">Chưa chọn chủ đề.</div>
            <p className="hist-empty-state__desc">
              Vui lòng chọn một chủ đề ở danh sách phía trên để xem các chương và bài học tương ứng.
            </p>
          </div>
        ) : isLoadingChapters ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-busy="true">
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
          </div>
        ) : chapters.length === 0 ? (
          <div className="hist-empty-state">
            <div className="hist-empty-state__title">Chủ đề này chưa có chương.</div>
            <p className="hist-empty-state__desc">
              Chủ đề &ldquo;{selectedTopic.title}&rdquo; hiện chưa có chương nào. Hãy thêm chương mới để tổ chức các bài học.
            </p>
            <button
              type="button"
              className="hist-btn hist-btn--primary"
              disabled={!isTeacher}
              onClick={onCreateChapterClick}
            >
              Thêm chương
            </button>
          </div>
        ) : !selectedChapter ? (
          <div className="hist-empty-state">
            <div className="hist-empty-state__title">Chưa chọn chương.</div>
            <p className="hist-empty-state__desc">
              Vui lòng chọn một chương trong chủ đề &ldquo;{selectedTopic.title}&rdquo; để quản lý danh sách bài học.
            </p>
          </div>
        ) : isLoadingLessons ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-busy="true">
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
          </div>
        ) : lessons.length === 0 ? (
          <div className="hist-empty-state">
            <div className="hist-empty-state__title">Chương này chưa có bài học.</div>
            <p className="hist-empty-state__desc">
              Chương &ldquo;{selectedChapter.title}&rdquo; hiện chưa có bài học nào. Hãy thêm bài học mới vào chương.
            </p>
            <button
              type="button"
              className="hist-btn hist-btn--primary"
              disabled={!isTeacher}
              onClick={onCreateLessonClick}
            >
              Thêm bài học
            </button>
          </div>
        ) : (
          <div className="hist-table-wrap">
            <table className="hist-table" aria-label="Danh sách bài học trong chương">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '36%' }}>Bài học</th>
                  <th scope="col" style={{ width: '26%' }}>Mốc thời gian</th>
                  <th scope="col" style={{ width: '16%' }}>Thứ tự</th>
                  <th scope="col" style={{ width: '22%' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {lessons.map((lesson) => {
                  const isSelected = activeLessonId === lesson.id;
                  return (
                    <tr
                      key={lesson.id}
                      className={isSelected ? 'hist-table__row--selected' : undefined}
                    >
                      <td>
                        <div className="hist-table__title-cell">
                          <span className="hist-table__lesson-title">{lesson.title}</span>
                          <span className="hist-table__lesson-code">
                            Mã: {lesson.code}
                            {lesson.location ? ` • ${lesson.location}` : ''}
                          </span>
                        </div>
                      </td>
                      <td>{lesson.event_date || '—'}</td>
                      <td>Thứ tự #{lesson.order_index}</td>
                      <td>
                        <div className="hist-table__actions">
                          <button
                            type="button"
                            className="hist-table__action-btn"
                            disabled={!isTeacher}
                            onClick={() => onEditLessonClick(lesson)}
                          >
                            Sửa
                          </button>
                          <span className="hist-table__sep" aria-hidden="true">
                            /
                          </span>
                          <button
                            type="button"
                            className="hist-table__action-btn hist-table__action-btn--danger"
                            disabled={!isTeacher}
                            onClick={() => onDeleteLessonClick(lesson)}
                          >
                            Xóa
                          </button>
                          <span className="hist-table__sep" aria-hidden="true">
                            /
                          </span>
                          <button
                            type="button"
                            className="hist-table__action-btn"
                            onClick={() => onViewLessonClick(lesson)}
                          >
                            Xem
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="hist-footnote">
          Xóa chủ đề hoặc chương có liên kết cần xác nhận và xử lý các dữ liệu phụ thuộc trước.
        </p>
      </div>
    </section>
  );
};
