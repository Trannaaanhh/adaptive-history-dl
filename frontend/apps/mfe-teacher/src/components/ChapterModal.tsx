import React, { useEffect, useState } from 'react';
import type {
  Chapter,
  ChapterCreatePayload,
  ChapterUpdatePayload,
  Topic,
} from '@adaptive-history/shared-types';
import { ApiError } from '../api/httpClient';

interface ChapterModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  parentTopic: Topic | null;
  initialChapter?: Chapter | null;
  defaultOrderIndex?: number;
  onClose: () => void;
  onSubmit: (payload: ChapterCreatePayload | ChapterUpdatePayload) => Promise<void>;
}

export const ChapterModal: React.FC<ChapterModalProps> = ({
  isOpen,
  mode,
  parentTopic,
  initialChapter,
  defaultOrderIndex = 0,
  onClose,
  onSubmit,
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [orderIndexStr, setOrderIndexStr] = useState('0');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && initialChapter) {
      setCode(initialChapter.code);
      setTitle(initialChapter.title);
      setSummary(initialChapter.summary ?? '');
      setDescription(initialChapter.description ?? '');
      setOrderIndexStr(String(initialChapter.order_index ?? 0));
    } else {
      setCode('');
      setTitle('');
      setSummary('');
      setDescription('');
      setOrderIndexStr(String(defaultOrderIndex));
    }
    setFieldErrors({});
    setGeneralError(null);
    setIsSubmitting(false);
  }, [isOpen, mode, initialChapter, defaultOrderIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !parentTopic) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedCode = code.trim();
    const trimmedTitle = title.trim();

    if (!trimmedCode) {
      nextErrors.code = 'Mã chương là bắt buộc.';
    } else if (trimmedCode.length > 50) {
      nextErrors.code = 'Mã chương không được vượt quá 50 ký tự.';
    }

    if (!trimmedTitle) {
      nextErrors.title = 'Tên chương là bắt buộc.';
    } else if (trimmedTitle.length > 200) {
      nextErrors.title = 'Tên chương không được vượt quá 200 ký tự.';
    }

    const parsedOrder = Number(orderIndexStr);
    if (orderIndexStr.trim() === '' || !Number.isInteger(parsedOrder)) {
      nextErrors.order_index = 'Thứ tự hiển thị phải là số nguyên.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setGeneralError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const payload: ChapterCreatePayload = {
        topic_id: parentTopic.id,
        code: code.trim(),
        title: title.trim(),
        summary: summary.trim() ? summary.trim() : null,
        description: description.trim() ? description.trim() : null,
        order_index: Number.parseInt(orderIndexStr, 10) || 0,
      };
      await onSubmit(payload);
      onClose();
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
    <div
      className="hist-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chapter-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="hist-modal">
        <div className="hist-modal__header">
          <div className="hist-modal__pill" id="chapter-modal-title">
            {mode === 'create' ? 'Thêm chương mới' : 'Chỉnh sửa chương'}
          </div>
          <button
            type="button"
            className="hist-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng hộp thoại"
          >
            Đóng
          </button>
        </div>

        <div className="hist-chip-row">
          <span className="hist-chip hist-chip--red">
            Thuộc chủ đề: {parentTopic.code} • {parentTopic.title}
          </span>
        </div>

        {generalError && (
          <div className="hist-notice hist-notice--error" role="alert">
            {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="hist-grid-2">
            <div className="hist-field">
              <label className="hist-label" htmlFor="chapter-code-input">
                Mã chương (Code) <span className="hist-label__req">*</span>
              </label>
              <input
                id="chapter-code-input"
                type="text"
                className={`hist-input ${fieldErrors.code ? 'hist-input--error' : ''}`}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: '' }));
                }}
                placeholder="VD: CH-1953-1954"
                maxLength={50}
                autoFocus
                disabled={isSubmitting}
              />
              {fieldErrors.code && (
                <span className="hist-field-error" role="alert">
                  {fieldErrors.code}
                </span>
              )}
            </div>

            <div className="hist-field">
              <label className="hist-label" htmlFor="chapter-order-input">
                Thứ tự hiển thị <span className="hist-label__req">*</span>
              </label>
              <input
                id="chapter-order-input"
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
                disabled={isSubmitting}
              />
              {fieldErrors.order_index && (
                <span className="hist-field-error" role="alert">
                  {fieldErrors.order_index}
                </span>
              )}
            </div>
          </div>

          <div className="hist-field">
            <label className="hist-label" htmlFor="chapter-title-input">
              Tên chương <span className="hist-label__req">*</span>
            </label>
            <input
              id="chapter-title-input"
              type="text"
              className={`hist-input ${fieldErrors.title ? 'hist-input--error' : ''}`}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="VD: Chiến dịch Đông–Xuân 1953–1954 và Điện Biên Phủ"
              maxLength={200}
              disabled={isSubmitting}
            />
            {fieldErrors.title && (
              <span className="hist-field-error" role="alert">
                {fieldErrors.title}
              </span>
            )}
          </div>

          <div className="hist-field">
            <label className="hist-label" htmlFor="chapter-summary-input">
              Tóm tắt chương
            </label>
            <textarea
              id="chapter-summary-input"
              className={`hist-textarea ${fieldErrors.summary ? 'hist-textarea--error' : ''}`}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Tóm tắt ngắn gọn nội dung chương..."
              rows={3}
              disabled={isSubmitting}
            />
            {fieldErrors.summary && (
              <span className="hist-field-error" role="alert">
                {fieldErrors.summary}
              </span>
            )}
          </div>

          <div className="hist-field">
            <label className="hist-label" htmlFor="chapter-description-input">
              Mô tả chi tiết
            </label>
            <textarea
              id="chapter-description-input"
              className={`hist-textarea ${fieldErrors.description ? 'hist-textarea--error' : ''}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả chi tiết mạch kiến thức của chương..."
              rows={3}
              disabled={isSubmitting}
            />
            {fieldErrors.description && (
              <span className="hist-field-error" role="alert">
                {fieldErrors.description}
              </span>
            )}
          </div>

          <div className="hist-btn-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              type="button"
              className="hist-btn hist-btn--outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="hist-btn hist-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Đang lưu...'
                : mode === 'create'
                  ? 'Lưu chương'
                  : 'Cập nhật chương'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
