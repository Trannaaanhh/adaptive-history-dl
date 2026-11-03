import { useState } from 'react';
import NotificationBell from '../../shell/src/components/NotificationBell';
import navDetail from './assets/nav-detail.svg';
import './css/TeacherNavBar.css';

export type TeacherNavTab = 'home' | 'report' | 'drag' | 'classes' | 'dag' | 'assignments' | 'questions' | 'ai-assistant' | 'media';

interface TeacherNavBarProps {
  activeTab: string;
  onNavigate?: (tab: string) => void;
}

const teacherNavItems: Array<[string, TeacherNavTab]> = [
  ['Trang chủ', 'home'],
  ['Báo cáo', 'report'],
  ['Sự kiện', 'drag'],
  ['Câu hỏi', 'questions'],
  ['Nạp tài liệu', 'ai-assistant'],
  ['Lớp học', 'assignments'],
  ['Trợ lý AI', 'ai-assistant'],
  ['Tư liệu', 'media'],
];

export default function TeacherNavBar({ activeTab, onNavigate }: TeacherNavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const normalizedActive = activeTab === 'classes' ? 'report' : activeTab === 'dag' ? 'drag' : activeTab;

  const handleClick = (tab: TeacherNavTab) => {
    setMenuOpen(false);
    if (tab === 'home') {
      onNavigate?.('home');
      return;
    }
    onNavigate?.(tab);
  };

  return (
    <nav className={`history-nav history-nav--teacher ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng giáo viên">
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>Điều hướng Cổng Giáo viên</span>
      </button>

      <div className="history-nav__items">
        {teacherNavItems.map(([label, tab]) => {
          const isActive = tab === normalizedActive;
          return (
            <button
              key={tab}
              type="button"
              className={`history-nav__item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleClick(tab)}
            >
              {isActive && <img src={navDetail} alt="" />}
              {label}
            </button>
          );
        })}
      </div>
      <NotificationBell onNavigate={onNavigate}/>
    </nav>
  );
}
