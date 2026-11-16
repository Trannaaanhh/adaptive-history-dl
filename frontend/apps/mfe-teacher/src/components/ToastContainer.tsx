import React from 'react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="hist-toast-stack" role="region" aria-label="Thông báo hệ thống" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`hist-toast ${t.type === 'success' ? 'hist-toast--success' : 'hist-toast--error'}`}
          role={t.type === 'error' ? 'alert' : 'status'}
        >
          <span>{t.message}</span>
          <button
            type="button"
            className="hist-toast__dismiss"
            onClick={() => onDismiss(t.id)}
            aria-label="Đóng thông báo"
          >
            Đóng
          </button>
        </div>
      ))}
    </div>
  );
};
