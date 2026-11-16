import React, { useEffect, useState } from 'react';
import { ApiError } from '../api/httpClient';

export type DeleteTargetType = 'topic' | 'chapter' | 'lesson' | 'relation';

export interface DeleteTarget {
  type: DeleteTargetType;
  id: string;
  code: string;
  title: string;
}

interface ConfirmDeleteModalProps {
  target: DeleteTarget | null;
  onClose: () => void;
  onConfirm: (target: DeleteTarget) => Promise<void>;
}

const TITLE_MAP: Record<DeleteTargetType, string> = {
  topic: 'Xác nhận xóa chủ đề',
  chapter: 'Xác nhận xóa chương',
  lesson: 'Xác nhận xóa bài học',
  relation: 'Xác nhận xóa quan hệ tiên quyết',
};

const QUESTION_MAP: Record<DeleteTargetType, string> = {
  topic: 'Bạn có chắc muốn xóa chủ đề này?',
  chapter: 'Bạn có chắc muốn xóa chương này?',
  lesson: 'Bạn có chắc muốn xóa bài học này?',
  relation: 'Bạn có chắc muốn xóa quan hệ tiên quyết này?',
};

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  target,
  onClose,
  onConfirm,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setIsDeleting(false);
    setErrorMessage(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, isDeleting, onClose]);

  if (!target) return null;

  const handleConfirm = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await onConfirm(target);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 && target.type === 'topic') {
          setErrorMessage(
            err.userMessage ||
              'Không thể xóa chủ đề vì vẫn còn chương hoặc quan hệ trong đồ thị.\nHãy xóa các ràng buộc trước.'
          );
        } else if (err.status === 409 && target.type === 'chapter') {
          setErrorMessage(
            'Không thể xóa chương vì vẫn còn bài học.\nHãy xóa hoặc di chuyển các bài học trước.'
          );
        } else {
          setErrorMessage(err.userMessage);
        }
      } else {
        setErrorMessage('Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="hist-modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onClose();
      }}
    >
      <div className="hist-modal">
        <div className="hist-modal__header">
          <div className="hist-modal__pill" id="confirm-delete-title">
            {TITLE_MAP[target.type]}
          </div>
          <button
            type="button"
            className="hist-modal__close"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Đóng hộp thoại"
          >
            Đóng
          </button>
        </div>

        <p style={{ fontSize: 21, fontWeight: 700, color: 'var(--hist-ink)' }}>
          {QUESTION_MAP[target.type]}
        </p>

        <div className="hist-detail-box">
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--hist-red)' }}>
            {target.code} • {target.title}
          </div>
          <div className="hist-footnote">
            Thao tác xóa không thể hoàn tác. Hệ thống sẽ kiểm tra ràng buộc dữ liệu phụ thuộc trước khi xóa.
          </div>
        </div>

        {errorMessage && (
          <div
            className="hist-notice hist-notice--error"
            role="alert"
            style={{ whiteSpace: 'pre-line', fontWeight: 600 }}
          >
            {errorMessage}
          </div>
        )}

        <div className="hist-btn-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <button
            type="button"
            className="hist-btn hist-btn--outline"
            onClick={onClose}
            disabled={isDeleting}
          >
            Hủy
          </button>
          <button
            type="button"
            className="hist-btn hist-btn--primary"
            onClick={handleConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
          </button>
        </div>
      </div>
    </div>
  );
};
