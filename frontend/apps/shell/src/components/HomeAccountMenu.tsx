import {useEffect, useId, useRef, useState} from 'react';
import {ChevronDown, LogOut, UserRound} from 'lucide-react';
import type {AuthUser} from '@adaptive-history/shared-types';

const roleLabels: Record<AuthUser['role'], string> = {
  STUDENT: 'Học sinh',
  TEACHER: 'Giáo viên',
  ADMIN: 'Quản trị viên',
  PARENT: 'Phụ huynh',
};

export default function HomeAccountMenu({user, onLogin, onProfile, onLogout}: {
  user: AuthUser | null;
  onLogin: () => void;
  onProfile: () => void;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);

  if (!user) return <button className="history-nav__item" type="button" onClick={onLogin}>Đăng nhập</button>;

  return <div className="history-account-menu" ref={root}>
    <button className="history-account-menu__trigger" type="button" aria-label={`Tài khoản ${user.full_name || user.username}`} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(value => !value)}>
      <span className="history-account-menu__avatar" aria-hidden="true"><UserRound size={21} /></span>
      <span className="history-account-menu__name">{user.full_name || user.username}</span>
      <ChevronDown className={open ? 'is-open' : ''} size={16} aria-hidden="true" />
    </button>
    {open && <div className="history-account-menu__dropdown" id={menuId}>
      <div className="history-account-menu__identity">
        <strong>{user.full_name || user.username}</strong>
        <span>{user.username} · {roleLabels[user.role]}</span>
      </div>
      <button type="button" onClick={() => {setOpen(false); onProfile();}}><UserRound size={17} aria-hidden="true" /> Hồ sơ</button>
      <button type="button" onClick={() => {setOpen(false); onLogout();}}><LogOut size={17} aria-hidden="true" /> Đăng xuất</button>
    </div>}
  </div>;
}
