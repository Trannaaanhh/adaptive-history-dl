import React, { useEffect, useState } from 'react';
import type {
  Chapter,
  LessonCreatePayload,
  LessonDetail,
  LessonUpdatePayload,
  Topic,
} from '@adaptive-history/shared-types';
import { ApiError } from '../api/httpClient';

interface LessonEditorSectionProps {
  sectionRef?: React.RefObject<HTMLElement>;
  selectedTopic: Topic | null;
  selectedChapter: Chapter | null;
  editingLesson: LessonDetail | null;
  isLoadingLessonDetail: boolean;
  defaultOrderIndex: number;
  isTeacher: boolean;
  onCreateLesson: (payload: LessonCreatePayload) => Promise<void>;
  onUpdateLesson: (id: string, payload: LessonUpdatePayload) => Promise<void>;
  onRequestDeleteLesson: (lesson: LessonDetail) => void;
  onResetToCreate: () => void;
}

export const LessonEditorSection: React.FC<LessonEditorSectionProps> = ({
  sectionRef,
  selectedTopic,
  selectedChapter,
  editingLesson,
  isLoadingLessonDetail,
  defaultOrderIndex,
  isTeacher,
  onCreateLesson,
  onUpdateLesson,
  onRequestDeleteLesson,
  onResetToCreate,
}) => {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [orderIndexStr, setOrderIndexStr] = useState('0');
  const [summary, setSummary] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditMode = Boolean(editingLesson);
  const isFormDisabled = !isTeacher || !selectedChapter || isLoadingLessonDetail || isSubmitting;

  useEffect(() => {
    if (editingLesson) {
      setTitle(editingLesson.title);
      setCode(editingLesson.code);
      setEventDate(editingLesson.event_date ?? '');
      setLocation(editingLesson.location ?? '');
      setOrderIndexStr(String(editingLesson.order_index ?? 0));
      setSummary(editingLesson.summary ?? '');
      setContentMarkdown(editingLesson.content_markdown ?? '');
    } else {
      setTitle('');
      setCode('');
      setEventDate('');
      setLocation('');
      setOrderIndexStr(String(defaultOrderIndex));
      setSummary('');
      setContentMarkdown('');
    }
    setFieldErrors({});
    setGeneralError(null);
    setShowPreview(false);
  }, [editingLesson, defaultOrderIndex, selectedChapter?.id]);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    const trimmedCode = code.trim();
    const trimmedSummary = summary.trim();
    const trimmedDate = eventDate.trim();
    const trimmedLocation = location.trim();

    if (!trimmedTitle) {
      nextErrors.title = 'Tên bài học là bắt buộc.';
    } else if (trimmedTitle.length > 200) {
      nextErrors.title = 'Tên bài học không được vượt quá 200 ký tự.';
    }

    if (!trimmedCode) {
      nextErrors.code = 'Mã bài học là bắt buộc.';
    } else if (trimmedCode.length > 50) {
      nextErrors.code = 'Mã bài học không được vượt quá 50 ký tự.';
    }

    if (!trimmedSummary) {
      nextErrors.summary = 'Tóm tắt bài học là bắt buộc.';
    }

    if (trimmedDate.length > 50) {
      nextErrors.event_date = 'Mốc thời gian không được vượt quá 50 ký tự.';
    }

    if (trimmedLocation.length > 150) {
      nextErrors.location = 'Địa danh không được vượt quá 150 ký tự.';
    }

    const parsedOrder = Number(orderIndexStr);
    if (orderIndexStr.trim() === '' || !Number.isInteger(parsedOrder)) {
      nextErrors.order_index = 'Thứ tự bài học phải là số nguyên.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormDisabled || !selectedChapter) return;
    setGeneralError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const parsedOrder = Number.parseInt(orderIndexStr, 10) || 0;

      if (isEditMode && editingLesson) {
        const updatePayload: LessonUpdatePayload = {
          chapter_id: selectedChapter.id,
          code: code.trim(),
          title: title.trim(),
          summary: summary.trim(),
          content_markdown: contentMarkdown.trim() ? contentMarkdown : null,
          event_date: eventDate.trim() ? eventDate.trim() : null,
          location: location.trim() ? location.trim() : null,
          order_index: parsedOrder,
          // Preserve existing coordinates so graph layout is never reset to 0
          coordinate_x: editingLesson.coordinate_x,
          coordinate_y: editingLesson.coordinate_y,
        };
        await onUpdateLesson(editingLesson.id, updatePayload);
      } else {
        const createPayload: LessonCreatePayload = {
          chapter_id: selectedChapter.id,
          code: code.trim(),
          title: title.trim(),
          summary: summary.trim(),
          content_markdown: contentMarkdown.trim() ? contentMarkdown : null,
          event_date: eventDate.trim() ? eventDate.trim() : null,
          location: location.trim() ? location.trim() : null,
          order_index: parsedOrder,
        };
        await onCreateLesson(createPayload);
        // Reset form for next lesson creation
        setTitle('');
        setCode('');
        setEventDate('');
        setLocation('');
        setSummary('');
        setContentMarkdown('');
        setFieldErrors({});
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
        }
        setGeneralError(err.userMessage);
      } else {
        setGeneralError('Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      className="hist-section"
      aria-labelledby="lesson-editor-heading"
    >
      <div className="hist-section__pill">
        <h2 className="hist-section__pill-text" id="lesson-editor-heading">
          SỬA BÀI HỌC &amp; TƯ LIỆU
        </h2>
      </div>

      <div className="hist-section__card">
        {/* Context status bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div className="hist-chip-row" style={{ width: 'auto' }}>
            <span className="hist-chip hist-chip--red">
              {isEditMode
                ? `Đang sửa bài học: ${editingLesson?.code}`
                : 'Chế độ: Thêm bài học mới'}
            </span>
            {selectedTopic && (
              <span className="hist-chip hist-chip--gray">
                Chủ đề: {selectedTopic.code}
              </span>
            )}
            {selectedChapter ? (
              <span className="hist-chip hist-chip--amber">
                Chương: {selectedChapter.code} • {selectedChapter.title}
              </span>
            ) : (
              <span className="hist-chip hist-chip--gray">
                Chưa chọn chương
              </span>
            )}
          </div>

          {isEditMode && (
            <button
              type="button"
              className="hist-btn hist-btn--outline hist-btn--sm"
              onClick={onResetToCreate}
              disabled={isSubmitting}
            >
              + Chuyển sang tạo bài học mới
            </button>
          )}
        </div>

        {!selectedChapter && (
          <div className="hist-notice">
            Vui lòng chọn một <strong>Chủ đề</strong> và <strong>Chương</strong> ở mục phía trên trước khi tạo hoặc chỉnh sửa bài học.
          </div>
        )}

        {generalError && (
          <div className="hist-notice hist-notice--error" role="alert">
            {generalError}
          </div>
        )}

        {isLoadingLessonDetail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-busy="true">
            <div className="hist-skeleton" />
            <div className="hist-skeleton" />
            <div className="hist-skeleton" style={{ height: 120 }} />
            <div className="hist-skeleton" style={{ height: 160 }} />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 22, width: '100%' }}
          >
            {/* Row 1: Tên bài học & Mã bài học */}
            <div className="hist-grid-2">
              <div className="hist-field">
                <label className="hist-label" htmlFor="lesson-title-input">
                  Tên bài học <span className="hist-label__req">*</span>
                </label>
                <input
                  id="lesson-title-input"
                  type="text"
                  className={`hist-input ${fieldErrors.title ? 'hist-input--error' : ''}`}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="VD: Chiến dịch Điện Biên Phủ"
                  maxLength={200}
                  disabled={isFormDisabled}
                />
                {fieldErrors.title && (
                  <span className="hist-field-error" role="alert">
                    {fieldErrors.title}
                  </span>
                )}
              </div>

              <div className="hist-field">
                <label className="hist-label" htmlFor="lesson-code-input">
                  Mã bài học <span className="hist-label__req">*</span>
                </label>
                <input
                  id="lesson-code-input"
                  type="text"
                  className={`hist-input ${fieldErrors.code ? 'hist-input--error' : ''}`}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: '' }));
                  }}
                  placeholder="VD: BH-DBP-1954"
                  maxLength={50}
                  disabled={isFormDisabled}
                />
                {fieldErrors.code && (
                  <span className="hist-field-error" role="alert">
                    {fieldErrors.code}
                  </span>
                )}
              </div>
            </div>

            {/* Row 2: Mốc thời gian, Địa danh, Thứ tự */}
            <div className="hist-grid-3">
              <div className="hist-field">
                <label className="hist-label" htmlFor="lesson-date-input">
                  Mốc thời gian (Niên đại)
                </label>
                <input
                  id="lesson-date-input"
                  type="text"
                  className={`hist-input ${fieldErrors.event_date ? 'hist-input--error' : ''}`}
                  value={eventDate}
                  onChange={(e) => {
                    setEventDate(e.target.value);
                    if (fieldErrors.event_date) {
                      setFieldErrors((prev) => ({ ...prev, event_date: '' }));
                    }
                  }}
                  placeholder="VD: 13/03–07/05/1954"
                  maxLength={50}
                  disabled={isFormDisabled}
                />
                {fieldErrors.event_date && (
                  <span className="hist-field-error" role="alert">
                    {fieldErrors.event_date}
                  </span>
                )}
              </div>

              <div className="hist-field">
                <label className="hist-label" htmlFor="lesson-location-input">
                  Địa danh
                </label>
                <input
                  id="lesson-location-input"
                  type="text"
                  className={`hist-input ${fieldErrors.location ? 'hist-input--error' : ''}`}
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (fieldErrors.location) {
                      setFieldErrors((prev) => ({ ...prev, location: '' }));
                    }
                  }}
                  placeholder="VD: Điện Biên • Tây Bắc"
                  maxLength={150}
                  disabled={isFormDisabled}
                />
                {fieldErrors.location && (
                  <span className="hist-field-error" role="alert">
                    {fieldErrors.location}
                  </span>
                )}
              </div>

              <div className="hist-field">
                <label className="hist-label" htmlFor="lesson-order-input">
                  Thứ tự <span className="hist-label__req">*</span>
                </label>
                <input
                  id="lesson-order-input"
                  type="number"
                  step={1}
                  className={`hist-input ${fieldErrors.order_index ? 'hist-input--error' : ''}`}
                  value={orderIndexStr}
                  onChange={(e) => {
                    setOrderIndexStr(e.target.value);
                    if (fieldErrors.order_index) {
                      setFieldErrors((prev) => ({ ...prev, order_index: '' }));
                    }
                  }}
                  disabled={isFormDisabled}
                />
                {fieldErrors.order_index && (
                  <span className="hist-field-error" role="alert">
                    {fieldErrors.order_index}
                  </span>
                )}
              </div>
            </div>

            {/* Row 3: Tóm tắt bài học */}
            <div className="hist-field">
              <label className="hist-label" htmlFor="lesson-summary-input">
                Tóm tắt <span className="hist-label__req">*</span>
              </label>
              <textarea
                id="lesson-summary-input"
                className={`hist-textarea ${fieldErrors.summary ? 'hist-textarea--error' : ''}`}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  if (fieldErrors.summary) setFieldErrors((prev) => ({ ...prev, summary: '' }));
                }}
                placeholder="Bối cảnh: Pháp gặp khó khăn sau các chiến dịch của ta. Kế hoạch Nava nhằm giành thắng lợi quân sự quyết định..."
                rows={3}
                disabled={isFormDisabled}
              />
              {fieldErrors.summary && (
                <span className="hist-field-error" role="alert">
                  {fieldErrors.summary}
                </span>
              )}
            </div>

            {/* Row 4: Nội dung (content_markdown) */}
            <div className="hist-field">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <label className="hist-label" htmlFor="lesson-content-input">
                  Nội dung (Markdown)
                </label>
                <button
                  type="button"
                  className="hist-btn hist-btn--outline hist-btn--sm"
                  onClick={() => setShowPreview((p) => !p)}
                  disabled={isFormDisabled}
                >
                  {showPreview ? 'Quay lại soạn thảo' : 'Xem trước nội dung'}
                </button>
              </div>

              {showPreview ? (
                <div className="hist-detail-box" style={{ minHeight: 180 }}>
                  {contentMarkdown.trim() ? (
                    <div className="hist-detail-markdown">{contentMarkdown}</div>
                  ) : (
                    <p className="hist-footnote">Chưa có nội dung Markdown để hiển thị.</p>
                  )}
                </div>
              ) : (
                <textarea
                  id="lesson-content-input"
                  className={`hist-textarea hist-textarea--large ${
                    fieldErrors.content_markdown ? 'hist-textarea--error' : ''
                  }`}
                  value={contentMarkdown}
                  onChange={(e) => setContentMarkdown(e.target.value)}
                  placeholder="Nhập nội dung bài học định dạng Markdown (Bối cảnh & nguyên nhân, Diễn biến chính, Kết quả & ý nghĩa lịch sử)..."
                  rows={6}
                  disabled={isFormDisabled}
                />
              )}
              {fieldErrors.content_markdown && (
                <span className="hist-field-error" role="alert">
                  {fieldErrors.content_markdown}
                </span>
              )}
            </div>

            {/* Action buttons matching Figma "Lưu bài học" & "Xóa bài học" */}
            <div className="hist-btn-row">
              <button
                type="submit"
                className="hist-btn hist-btn--primary"
                disabled={isFormDisabled}
              >
                {isSubmitting
                  ? 'Đang lưu...'
                  : isEditMode
                    ? 'Lưu bài học'
                    : 'Tạo bài học'}
              </button>

              {isEditMode && editingLesson && (
                <button
                  type="button"
                  className="hist-btn hist-btn--outline"
                  disabled={isFormDisabled}
                  onClick={() => onRequestDeleteLesson(editingLesson)}
                >
                  Xóa bài học
                </button>
              )}

              <button
                type="button"
                className="hist-btn hist-btn--outline"
                disabled={isSubmitting || !selectedChapter}
                onClick={() => {
                  if (isEditMode) {
                    onResetToCreate();
                  } else {
                    setTitle('');
                    setCode('');
                    setEventDate('');
                    setLocation('');
                    setSummary('');
                    setContentMarkdown('');
                    setFieldErrors({});
                    setGeneralError(null);
                  }
                }}
              >
                {isEditMode ? 'Hủy chỉnh sửa' : 'Làm mới biểu mẫu'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
