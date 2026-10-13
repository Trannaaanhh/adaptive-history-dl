import { useEffect, useState } from 'react';
import type { ApiClient, RoleAccount, UserRole } from '../../../packages/shared-types';
import AdminAccounts from './AdminAccounts';

type Props = { account: RoleAccount; tab: string; api: ApiClient; onNavigate: (tab: string) => void };
const names: Record<UserRole, string> = { STUDENT: 'Học sinh', TEACHER: 'Giáo viên', ADMIN: 'Quản trị viên' };

export default function AdminConsole({ account, tab, api, onNavigate }: Props) {
  const [users, setUsers] = useState<RoleAccount[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (tab !== 'overview') return;
    let cancelled = false;
    void api<RoleAccount[]>('/auth/users', {}, true)
      .then(data => { if (!cancelled) { setUsers(data); setError(''); } })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Không tải được tài khoản'); });
    return () => { cancelled = true; };
  }, [api, tab]);

  return <div className="role-stack" data-testid="admin-console">
    <section className="role-hero role-hero-admin"><div><span className="role-eyebrow">KHÔNG GIAN QUẢN TRỊ</span><h1>Trung tâm quản trị</h1><p>Xin chào, {account.full_name}. Quản lý tài khoản và quyền truy cập của hệ thống.</p></div><div className="role-hero-symbol" aria-hidden="true">⬡</div></section>
    {error && <div className="role-alert" role="alert">{error}</div>}
    {tab === 'overview' && <>
      <div className="role-stats"><article className="role-stat"><span>Tổng tài khoản</span><strong>{users?.length ?? '—'}</strong><small>Trong cơ sở dữ liệu</small></article><article className="role-stat"><span>Đang hoạt động</span><strong>{users?.filter(user => user.status === 'ACTIVE').length ?? '—'}</strong><small>Được phép đăng nhập</small></article><article className="role-stat"><span>Bị khóa</span><strong>{users?.filter(user => user.status === 'LOCKED').length ?? '—'}</strong><small>Không thể đăng nhập</small></article></div>
      <section className="role-panel"><div className="role-panel-heading"><div><span className="role-kicker">PHÂN BỔ VAI TRÒ</span><h2>Tài khoản theo phân hệ</h2></div><button className="role-button role-button-quiet" onClick={() => onNavigate('accounts')}>Quản lý tài khoản →</button></div><div className="role-role-grid">{(['STUDENT', 'TEACHER', 'ADMIN'] as const).map(role => <article className="role-role-card" key={role}><span>{names[role]}</span><strong>{users?.filter(user => user.role === role).length ?? '—'}</strong><small>{role}</small></article>)}</div></section>
      <section className="role-panel role-prompt"><div><span className="role-kicker">QUYỀN TRUY CẬP</span><h2>Quản lý người dùng và vai trò</h2><p>Tạo tài khoản giáo viên, khóa tài khoản và thay đổi role trong phần quản lý.</p></div><button className="role-button" onClick={() => onNavigate('accounts')}>Mở quản lý</button></section>
    </>}
    {tab === 'accounts' && <AdminAccounts current={account} />}
  </div>;
}
