import { useEffect, useRef, useState } from 'react';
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
  const [pinned, setPinned] = useState(false);
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updatePinned = () => setPinned((slotRef.current?.getBoundingClientRect().top ?? 1) <= 0);
    updatePinned();
    window.addEventListener('scroll', updatePinned, { passive: true });
    window.addEventListener('resize', updatePinned);
    return () => {
      window.removeEventListener('scroll', updatePinned);
      window.removeEventListener('resize', updatePinned);
    };
  }, []);

  const handleClick = (tab: PortalNavTab) => {
    setMenuOpen(false);
    if (tab === 'home') {
      onNavigate?.('home');
      return;
    }
    onNavigate?.(tab);
  };

  return (
    <div className="history-nav-slot" ref={slotRef}>
    <nav className={`history-nav ${menuOpen ? 'is-open' : ''} ${pinned ? 'is-pinned' : ''}`} aria-label="Điều hướng học sinh">
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>{menuOpen ? '✕' : '☰'}</span>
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
              onClick={() => handleClick(tab)}
            >
              {isActive && <img src={navDetail} alt="" />}
              {label}
            </button>
          );
        })}
      </div>
    </nav>
    </div>
  );
}
