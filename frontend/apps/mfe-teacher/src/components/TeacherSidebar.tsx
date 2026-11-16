import React, { useState } from 'react';
import type { Chapter, Topic, UserRole } from '@adaptive-history/shared-types';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/httpClient';

interface TeacherSidebarProps {
  selectedTopic: Topic | null;
  selectedChapter: Chapter | null;
  topicsCount: number;
  chaptersCount: number;
  lessonsCount: number;
  activeLessonTitle: string | null;
  onRefreshData: () => void;
  onAuthSuccess: (message: string) => void;
}

const QUICK_LINKS = [
  'Tổng quan & báo cáo →',
  'Cây sự kiện →',
  'Ngân hàng câu hỏi →',
  'Trợ lý sư phạm →',
  'Lớp học & giao bài →',
  'Thư viện tư liệu →',
];

export const TeacherSidebar: React.FC<TeacherSidebarProps> = ({
  selectedTopic,
  selectedChapter,
  topicsCount,
  chaptersCount,
  lessonsCount,
  activeLessonTitle,
  onRefreshData,
  onAuthSuccess,
}) => {
  const { user, token, isTeacher, login, updateSession } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [username, setUsername] = useState(user.username || 'giaovien1');
  const [password, setPassword] = useState('secret');
  const [manualToken, setManualToken] = useState(token ?? '');
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const openAuthModal = () => {
    setUsername(user.username || 'giaovien1');
    setManualToken(token ?? '');
    setSelectedRole(user.role);
    setAuthError(null);
    setIsAuthModalOpen(true);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setAuthError(null);
    setIsLoggingIn(true);

    try {
      await login(username.trim(), password);
      setIsAuthModalOpen(false);
      onAuthSuccess('Đăng nhập thành công. Đang tải lại dữ liệu...');
      onRefreshData();
    } catch (err) {
      if (err instanceof ApiError) {
        setAuthError(err.userMessage);
      } else {
        setAuthError('Không thể đăng nhập. Vui lòng kiểm tra tài khoản hoặc kết nối máy chủ.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleApplyManualConfig = () => {
    updateSession({
      token: manualToken,
      role: selectedRole,
      fullName: selectedRole === 'TEACHER' ? 'Trần Thu Hà' : 'Nguyễn Minh Anh',
    });
    setIsAuthModalOpen(false);
    onAuthSuccess('Đã cập nhật phiên làm việc.');
    onRefreshData();
  };

  return (
    <aside className="hist-col-sidebar" aria-label="Thanh bên thông tin giáo viên">
      {/* CARD 1: TÀI KHOẢN */}
      <section className="hist-section" aria-labelledby="sidebar-account-heading">
        <div className="hist-section__pill">
          <h2 className="hist-section__pill-text" id="sidebar-account-heading">
            TÀI KHOẢN
          </h2>
        </div>

        <div className="hist-section__card">
          <div className="hist-sidebar-text-lg">{user.full_name}</div>

          <div>
            <span className={`hist-chip ${isTeacher ? 'hist-chip--red' : 'hist-chip--amber'}`}>
              {isTeacher ? 'Giáo viên' : 'Học sinh (Chỉ đọc)'}
            </span>
          </div>

          <div className="hist-sidebar-text-md">THPT Nguyễn Du • Lớp 12A1</div>

          <div className="hist-sidebar-text-sm">
            {token ? 'Đã kết nối phiên xác thực JWT' : 'Dữ liệu minh họa • 12/10/2026'}
          </div>

          <div>
            <button
              type="button"
              className="hist-btn hist-btn--outline"
              onClick={openAuthModal}
            >
              Hồ sơ &amp; bảo mật
            </button>
          </div>
        </div>
      </section>

      {/* CARD 2: NGỮ CẢNH ĐANG CHỌN (Visual match to Figma's 2nd sidebar card) */}
      <section className="hist-section" aria-labelledby="sidebar-context-heading">
        <div className="hist-section__pill">
          <h2 className="hist-section__pill-text" id="sidebar-context-heading">
            NGỮ CẢNH
          </h2>
        </div>

        <div className="hist-section__card">
          <div>
            <span className="hist-chip hist-chip--amber">
              {selectedChapter ? 'Đang biên soạn' : 'Chờ chọn chương'}
            </span>
          </div>

          <div className="hist-sidebar-text-md">
            {selectedTopic
              ? `Chủ đề: ${selectedTopic.code} • ${chaptersCount} chương`
              : `Tổng số: ${topicsCount} chủ đề trong hệ thống`}
          </div>

          <div className="hist-sidebar-text-md">
            {selectedChapter
              ? `Chương: ${selectedChapter.code} • ${lessonsCount} bài học`
              : 'Chưa chọn chương cụ thể'}
          </div>

          <div className="hist-sidebar-text-md">
            {activeLessonTitle
              ? `Bài đang sửa: ${activeLessonTitle}`
              : 'Chọn 1 bài học để sửa hoặc tạo mới'}
          </div>

          <div>
            <button
              type="button"
              className="hist-btn hist-btn--outline"
              onClick={onRefreshData}
            >
              Tải lại dữ liệu
            </button>
          </div>
        </div>
      </section>

      {/* CARD 3: TRUY CẬP NHANH */}
      <section className="hist-section" aria-labelledby="sidebar-quick-heading">
        <div className="hist-section__pill">
          <h2 className="hist-section__pill-text" id="sidebar-quick-heading">
            TRUY CẬP NHANH
          </h2>
        </div>

        <div className="hist-section__card">
          {QUICK_LINKS.map((label, idx) => (
            <button
              key={label}
              type="button"
              className="hist-quick-link"
              onClick={() => {
                if (idx === 1) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* AUTH / PROFILE MODAL */}
      {isAuthModalOpen && (
        <div
          className="hist-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isLoggingIn) {
              setIsAuthModalOpen(false);
            }
          }}
        >
          <div className="hist-modal">
            <div className="hist-modal__header">
              <div className="hist-modal__pill" id="auth-modal-title">
                Hồ sơ &amp; xác thực
              </div>
              <button
                type="button"
                className="hist-modal__close"
                onClick={() => setIsAuthModalOpen(false)}
                aria-label="Đóng hộp thoại"
              >
                Đóng
              </button>
            </div>

            {authError && (
              <div className="hist-notice hist-notice--error" role="alert">
                {authError}
              </div>
            )}

            <form
              onSubmit={handleLoginSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <div className="hist-field-hint">
                Đăng nhập vào Core Service (<code>/api/v1/auth/login</code>) bằng tài khoản giáo viên để nhận JWT Token:
              </div>

              <div className="hist-grid-2">
                <div className="hist-field">
                  <label className="hist-label" htmlFor="auth-username-input">
                    Tên đăng nhập
                  </label>
                  <input
                    id="auth-username-input"
                    type="text"
                    className="hist-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={isLoggingIn}
                  />
                </div>

                <div className="hist-field">
                  <label className="hist-label" htmlFor="auth-password-input">
                    Mật khẩu
                  </label>
                  <input
                    id="auth-password-input"
                    type="password"
                    className="hist-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoggingIn}
                  />
                </div>
              </div>

              <div className="hist-btn-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="hist-btn hist-btn--primary hist-btn--sm"
                  disabled={isLoggingIn}
                >
                  {isLoggingIn ? 'Đang đăng nhập...' : 'Đăng nhập nhận Token'}
                </button>
              </div>
            </form>

            <hr style={{ border: 'none', borderTop: '1px solid var(--hist-table-divider)' }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="hist-field">
                <label className="hist-label" htmlFor="auth-role-select">
                  Vai trò hiển thị (RBAC)
                </label>
                <select
                  id="auth-role-select"
                  className="hist-select"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                >
                  <option value="TEACHER">TEACHER (Giáo viên - Toàn quyền CRUD)</option>
                  <option value="STUDENT">STUDENT (Học sinh - Chỉ xem)</option>
                </select>
              </div>

              <div className="hist-field">
                <label className="hist-label" htmlFor="auth-token-input">
                  Access Token (Bearer JWT)
                </label>
                <input
                  id="auth-token-input"
                  type="text"
                  className="hist-input"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Dán JWT token tại đây nếu muốn cấu hình thủ công..."
                />
              </div>

              <div className="hist-btn-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="hist-btn hist-btn--outline hist-btn--sm"
                  onClick={() => setIsAuthModalOpen(false)}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  className="hist-btn hist-btn--primary hist-btn--sm"
                  onClick={handleApplyManualConfig}
                >
                  Lưu cấu hình phiên
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
