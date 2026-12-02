import {useState} from 'react';
import type {AuthUser} from '@adaptive-history/shared-types';
import HomeAccountMenu from './HomeAccountMenu';
import NotificationBell from './NotificationBell';

export const publicNavItems = [
  ['Trang chủ', 'home'],
  ['Bài đọc', 'featured'],
  ['Chương trình', 'curriculum'],
  ['Tham quan 360°', 'tours'],
  ['Cổng học tập', 'portals'],
] as const;

type Props = {
  currentUser: AuthUser | null;
  activeSection: string;
  home?: boolean;
  onOpenLogin: () => void;
  onLogout: () => void;
  onNavigate?: (tab: string) => void;
};

export default function PublicNavigation({currentUser, activeSection, home = false, onOpenLogin, onLogout, onNavigate}: Props) {
  const [open, setOpen] = useState(false);
  return (
    <nav className={`history-nav ${open ? 'is-open' : ''}`} aria-label="Điều hướng chính">
      <button className="history-nav__toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Mở điều hướng">
        <span>Điều hướng</span>
      </button>
      <div className="history-nav__items">
        {publicNavItems.map(([label, target]) => (
          <a
            key={target}
            href={target === 'tours' ? '/?view=tours' : home ? '#' + target : '/#' + target}
            className={`history-nav__item ${activeSection === target ? 'is-active' : ''}`}
            aria-current={activeSection === target ? target === 'tours' ? 'page' : 'location' : undefined}
            onClick={event => {
              setOpen(false);
              if (target === 'tours' && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && onNavigate) {
                event.preventDefault();
                onNavigate('tours');
              }
            }}
          >{label}</a>
        ))}
        <HomeAccountMenu user={currentUser} onLogin={onOpenLogin} onProfile={() => onNavigate?.('profile')} onLogout={onLogout}/>
      </div>
      <NotificationBell onNavigate={onNavigate}/>
    </nav>
  );
}
