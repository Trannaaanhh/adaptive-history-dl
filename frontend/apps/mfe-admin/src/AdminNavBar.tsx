import { useState } from 'react';
import NotificationBell from '../../shell/src/components/NotificationBell';
import navDetail from './assets/nav-detail.svg';
import './css/AdminNavBar.css';

export type AdminNavTab = 'home' | 'users' | 'guardrails' | 'audit' | 'system' | 'content-review' | 'classrooms';

interface AdminNavBarProps {
  activeTab: AdminNavTab;
  onNavigate?: (tab: string) => void;
}

const adminNavItems: Array<[string, AdminNavTab]> = [
  ['Trang chủ', 'home'],
  ['Tài khoản & phân quyền', 'users'],
  ['Duyệt học liệu', 'content-review'],
  ['Lớp học', 'classrooms'],
  ['Giám sát kiểm duyệt', 'guardrails'],
  ['Nhật ký hệ thống', 'audit'],
  ['Hạ tầng & Dịch vụ', 'system'],
];

export default function AdminNavBar({ activeTab, onNavigate }: AdminNavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleClick = (tab: AdminNavTab) => {
    setMenuOpen(false);
    if (tab === 'home') {
      onNavigate?.('home');
      return;
    }
    onNavigate?.(tab);
  };

  return (
    <nav className={`history-nav history-nav--admin ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng quản trị viên">
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>Điều hướng Cổng Quản trị viên</span>
      </button>

      <div className="history-nav__items">
        {adminNavItems.map(([label, tab]) => {
          const isActive = tab === activeTab;
          return (
            <button
              key={tab}
              type="button"
              className={`history-nav__item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleClick(tab)}
            >
              {isActive && <img src={navDetail} alt="" />}
              <span className="history-nav__label">{label}</span>
            </button>
          );
        })}
      </div>
      <NotificationBell onNavigate={onNavigate}/>
    </nav>
  );
}
