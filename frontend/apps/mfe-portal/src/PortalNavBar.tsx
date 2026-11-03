import { useState } from 'react';
import NotificationBell from '../../shell/src/components/NotificationBell';
import navDetail from './assets/nav-detail.svg';
import './css/PortalNavBar.css';

export type PortalNavTab = 'home' | 'map' | 'lessons' | 'cat' | 'scanner' | 'chat' | 'notebook' | 'profile';

interface PortalNavBarProps {
  activeTab: PortalNavTab;
  onNavigate?: (tab: string) => void;
}

const portalNavItems: Array<[string, PortalNavTab]> = [
  ['Trang chủ', 'home'],
  ['Bản đồ', 'map'],
  ['Bài học', 'lessons'],
  ['Bài tập & CAT', 'cat'],
  ['Quét tư liệu', 'scanner'],
  ['Gia sư AI', 'chat'],
  ['Sổ tay', 'notebook'],
  ['Hồ sơ & bảo mật', 'profile'],
];

export default function PortalNavBar({ activeTab, onNavigate }: PortalNavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleClick = (tab: PortalNavTab) => {
    setMenuOpen(false);
    if (tab === 'home') {
      onNavigate?.('home');
      return;
    }
    onNavigate?.(tab);
  };

  return (
    <nav className={`history-nav history-nav--portal ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>Điều hướng</span>
      </button>

      <div className="history-nav__items">
        {portalNavItems.map(([label, tab]) => {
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
              {label}
            </button>
          );
        })}
      </div>
      <NotificationBell onNavigate={onNavigate}/>
    </nav>
  );
}
