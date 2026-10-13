import { useEffect, useState } from 'react';
import { BookOpen, BrainCircuit, Compass, LayoutDashboard, LogOut, Network, Shield, Users } from 'lucide-react';
import AuthScreen from './AuthScreen';
import ChangePassword from './ChangePassword';
import { api, clearTokens, restoreSession, savedTokens, type Account, type Role } from './auth';
import StudentPortal from '../../mfe-portal/src/StudentPortal';
import TeacherStudio from '../../mfe-teacher/src/TeacherStudio';
import AdminConsole from '../../mfe-admin/src/AdminConsole';
import './role.css';

const rolePath: Record<Role, string> = { STUDENT: '/student', TEACHER: '/teacher', ADMIN: '/admin' };
const roleName: Record<Role, string> = { STUDENT: 'Học sinh', TEACHER: 'Giáo viên', ADMIN: 'Quản trị viên' };
const navigation = {
  STUDENT: [{ id: 'overview', label: 'Tổng quan', icon: LayoutDashboard }, { id: 'map', label: 'Cây tri thức', icon: Compass }, { id: 'exam', label: 'Kiểm tra thích ứng', icon: BrainCircuit }],
  TEACHER: [{ id: 'overview', label: 'Tổng quan', icon: LayoutDashboard }, { id: 'topics', label: 'Chủ đề lịch sử', icon: BookOpen }],
  ADMIN: [{ id: 'overview', label: 'Tổng quan', icon: LayoutDashboard }, { id: 'accounts', label: 'Tài khoản & phân quyền', icon: Users }]
};

function navigateToRole(role: Role) {
  const path = rolePath[role];
  if (window.location.pathname !== path) window.history.replaceState(null, '', path);
}

export default function App() {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void restoreSession().then(tokens => {
      if (cancelled) return;
      const account = tokens?.user || null;
      setUser(account);
      if (account) navigateToRole(account.role);
      else if (window.location.pathname !== '/login') window.history.replaceState(null, '', '/login');
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    function guardRoute() {
      if (user) navigateToRole(user.role);
      else if (window.location.pathname !== '/login') window.history.replaceState(null, '', '/login');
    }
    window.addEventListener('popstate', guardRoute);
    return () => window.removeEventListener('popstate', guardRoute);
  }, [user]);

  function handleLogin(account: Account) {
    setUser(account);
    setActiveTab('overview');
    navigateToRole(account.role);
  }

  async function logout() {
    const refreshToken = savedTokens()?.refresh_token;
    if (refreshToken) {
      await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }, true).catch(() => undefined);
    }
    clearTokens();
    setUser(null);
    setActiveTab('overview');
    window.history.replaceState(null, '', '/login');
  }

  if (loading) return <div className="role-loading">Đang kiểm tra phiên đăng nhập…</div>;
  if (!user) return <AuthScreen onLogin={handleLogin} />;

  return <div className={`role-shell role-${user.role.toLowerCase()}`}>
    <aside className="role-sidebar">
      <div className="role-brand"><div className="role-brand-mark">LS</div><div><strong>Lịch Sử Thích Ứng</strong><small>PTIT LEARNING SPACE</small></div></div>
      <div className="role-sidebar-caption">PHÂN HỆ {roleName[user.role].toUpperCase()}</div>
      <nav className="role-navigation" aria-label="Điều hướng phân hệ">{navigation[user.role].map(item => <button key={item.id} className={`role-nav-link ${activeTab === item.id ? 'is-active' : ''}`} onClick={() => setActiveTab(item.id)} aria-current={activeTab === item.id ? 'page' : undefined}><item.icon size={19} /><span>{item.label}</span></button>)}</nav>
      <div className="role-sidebar-bottom"><div className="role-person"><div className="role-person-avatar">{user.full_name.charAt(0).toUpperCase()}</div><div><strong>{user.full_name}</strong><small>{user.email}</small></div></div><button className="role-side-action" onClick={() => setChangingPassword(true)}><Shield size={17} /> Đổi mật khẩu</button><button className="role-side-action role-logout" onClick={() => void logout()}><LogOut size={17} /> Đăng xuất</button></div>
    </aside>
    <main className="role-main"><header className="role-topbar"><div><span className="role-topbar-kicker">HÀNH TRÌNH LỊCH SỬ VIỆT NAM</span><strong>{roleName[user.role]} <span className="role-topbar-divider">/</span> {navigation[user.role].find(item => item.id === activeTab)?.label}</strong></div><div className="role-topbar-user"><Network size={17} /><span>{user.username}</span></div></header><div className="role-content">
      {user.role === 'STUDENT' && <StudentPortal account={user} tab={activeTab} api={api} onNavigate={setActiveTab} />}
      {user.role === 'TEACHER' && <TeacherStudio account={user} tab={activeTab} api={api} onNavigate={setActiveTab} />}
      {user.role === 'ADMIN' && <AdminConsole account={user} tab={activeTab} api={api} onNavigate={setActiveTab} />}
    </div></main>
    {changingPassword && <ChangePassword onClose={() => setChangingPassword(false)} onDone={() => { setChangingPassword(false); void logout(); }} />}
  </div>;
}
