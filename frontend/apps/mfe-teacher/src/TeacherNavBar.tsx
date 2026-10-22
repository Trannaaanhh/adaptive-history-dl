import { useState } from 'react';
import navDetail from './assets/nav-detail.svg';
import './css/TeacherNavBar.css';

export type TeacherNavTab = 'home' | 'classes' | 'assignments' | 'questions' | 'ai-assistant' | 'media';

interface TeacherNavBarProps {
  activeTab: TeacherNavTab;
  onNavigate?: (tab: string) => void;
}

const teacherNavItems: Array<[string, TeacherNavTab]> = [
  ['Trang chủ', 'home'],
  ['Tổng quan lớp', 'classes'],
  ['Giao bài tập', 'assignments'],
  ['Ngân hàng đề', 'questions'],
  ['Trợ lý AI', 'ai-assistant'],
  ['Kho tư liệu', 'media'],
];

export default function TeacherNavBar({ activeTab, onNavigate }: TeacherNavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleClick = (tab: TeacherNavTab) => {
    setMenuOpen(false);
    if (tab === 'home') {
      onNavigate?.('home');
      return;
    }
    onNavigate?.(tab);
  };

  return (
    <nav className={`history-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng giáo viên">
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>{menuOpen ? '✕' : '☰'}</span>
        <span>Điều hướng Cổng Giáo viên</span>
      </button>

      <div className="history-nav__items">
        {teacherNavItems.map(([label, tab]) => {
          const isActive = tab === activeTab;
          return (
            <button
              key={tab}
              type="button"
              className={`history-nav__item ${isActive ? 'is-active' : ''}`}
              onClick={() => handleClick(tab)}
            >
              {isActive && <img src={navDetail} alt="" />}
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
