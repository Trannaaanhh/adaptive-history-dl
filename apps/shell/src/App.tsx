import { useEffect, useState } from 'react';
import { BookOpen, BrainCircuit, Compass, LayoutDashboard, LogOut, Shield, Users } from 'lucide-react';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import ChangePassword from './ChangePassword';
import { RemoteView } from './RemoteView';
import { api, clearTokens, restoreSession, savedTokens, type Account, type Role } from './auth';
import AdminAccounts from '../../mfe-admin/src/AdminAccounts';
import './role.css';

type PublicPage = 'home' | 'login' | 'register';
const roleNames: Record<Role, string> = { STUDENT: 'Học sinh', TEACHER: 'Giáo viên', ADMIN: 'Quản trị viên' };
const defaultTabs: Record<Role, string> = { STUDENT: 'map', TEACHER: 'heatmap', ADMIN: 'users' };
const nav = {
  STUDENT: [{ id: 'map', label: 'Cây tri thức', icon: Compass }, { id: 'cat', label: 'Kiểm tra thích ứng', icon: BrainCircuit }, { id: 'profile', label: 'Hồ sơ & bảo mật', icon: Shield }],
  TEACHER: [{ id: 'heatmap', label: 'Tổng quan lớp', icon: LayoutDashboard }, { id: 'bank', label: 'Ngân hàng câu hỏi', icon: BookOpen }, { id: 'classes', label: 'Lớp học & giao bài', icon: Users }],
  ADMIN: [{ id: 'users', label: 'Tài khoản & phân quyền', icon: Users }, { id: 'monitor', label: 'Giám sát hệ thống', icon: LayoutDashboard }],
};

export default function App() {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<PublicPage>('home');
  const [tab, setTab] = useState('map');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    void restoreSession().then(tokens => {
      if (!active) return;
      if (tokens) { setUser(tokens.user); setTab(defaultTabs[tokens.user.role]); }
      else if (window.location.pathname === '/register') setPage('register');
      else if (window.location.pathname === '/login' || ['/student', '/teacher', '/admin'].includes(window.location.pathname)) setPage('login');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function openPage(next: PublicPage) {
    setPage(next);
    window.history.pushState(null, '', next === 'home' ? '/' : `/${next}`);
  }
  function loggedIn(account: Account) {
    setUser(account);
    setTab(defaultTabs[account.role]);
    window.history.replaceState(null, '', `/${account.role.toLowerCase()}`);
  }
  async function logout() {
    const refreshToken = savedTokens()?.refresh_token;
    if (refreshToken) await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }, true).catch(() => undefined);
    clearTokens(); setUser(null); setChangingPassword(false); openPage('login');
  }
  useEffect(() => {
    function handleHistory() {
      if (user) { window.history.replaceState(null, '', `/${user.role.toLowerCase()}`); return; }
      setPage(window.location.pathname === '/register' ? 'register' : window.location.pathname === '/login' ? 'login' : 'home');
    }
    window.addEventListener('popstate', handleHistory);
    return () => window.removeEventListener('popstate', handleHistory);
  }, [user]);

  if (loading) return <div className="role-loading">Đang kiểm tra phiên đăng nhập…</div>;
  if (!user) {
    if (page === 'home') return <HomePage onOpenPortal={() => openPage('login')} onOpenLogin={() => openPage('login')} />;
    if (page === 'register') return <RegistrationPage onHome={() => openPage('home')} onLogin={() => openPage('login')} onOpenPortal={() => openPage('login')} onNavigateHome={section => { openPage('home'); setTimeout(() => document.getElementById(section)?.scrollIntoView(), 0); }} />;
    return <LoginPage onHome={() => openPage('home')} onRegister={() => openPage('register')} onOpenPortal={() => openPage('login')} onNavigateHome={section => { openPage('home'); setTimeout(() => document.getElementById(section)?.scrollIntoView(), 0); }} onAuthenticated={loggedIn} />;
  }

  return <div className={`role-shell role-${user.role.toLowerCase()}`}>
    <header className="role-toolbar">
      <div className="role-identity"><span className="role-identity-mark">LS</span><div><strong>{user.full_name}</strong><small>Cổng {roleNames[user.role]}</small></div></div>
      <nav className="role-navigation" aria-label="Điều hướng phân hệ">{nav[user.role].map(item => <button key={item.id} className={`role-nav-link ${tab === item.id ? 'is-active' : ''}`} onClick={() => setTab(item.id)} aria-current={tab === item.id ? 'page' : undefined}><item.icon size={17} /><span>{item.label}</span></button>)}</nav>
      <div className="role-actions"><button className="role-action" aria-label="Đổi mật khẩu" onClick={() => setChangingPassword(true)}><Shield size={17} /><span>Đổi mật khẩu</span></button><button className="role-action role-logout" aria-label="Đăng xuất" onClick={() => void logout()}><LogOut size={17} /><span>Đăng xuất</span></button></div>
    </header>
    <main className={`role-content${user.role === 'ADMIN' && tab === 'users' ? ' role-content-accounts' : ''}`}>
      {user.role === 'ADMIN' && tab === 'users' ? <AdminAccounts current={user} /> : <RemoteView role={user.role} activeTab={tab} onNavigate={setTab} />}
    </main>
    {changingPassword && <ChangePassword onClose={() => setChangingPassword(false)} onDone={() => void logout()} />}
  </div>;
}
