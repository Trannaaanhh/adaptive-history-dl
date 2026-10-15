<<<<<<< HEAD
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
=======
import React, { useState } from 'react';
import { RemoteView, ServiceStatus } from './RemoteView';
import { 
  Compass, BookOpen, BrainCircuit, Camera, MessageSquare, 
  Layers, Users, ShieldAlert, BarChart3, CheckCircle2, 
  Flame, Sparkles, Send, Award, UserRound, Activity
} from 'lucide-react';

import type {UserRole} from '@adaptive-history/shared-types';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import './pages/ProfileHost.css';

export default function App() {
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [activeTab, setActiveTab] = useState<string>('map');
  const [showHome, setShowHome] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);

  const openPortal = (nextRole: UserRole) => {
    setRole(nextRole);
    setActiveTab(nextRole === 'STUDENT' ? 'map' : nextRole === 'TEACHER' ? 'dag' : 'users');
    setShowLogin(false);
    setShowRegistration(false);
    setShowHome(false);
  };

  const navigateHomeSection = (section: string) => {
    setShowRegistration(false);
    setShowLogin(false);
    setShowHome(true);
    window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  if (showRegistration) {
    return <RegistrationPage onHome={() => { setShowRegistration(false); setShowHome(true); }} onLogin={() => { setShowRegistration(false); setShowLogin(true); }} onOpenPortal={openPortal} onNavigateHome={navigateHomeSection} />;
  }

  if (showLogin) {
    return <LoginPage onHome={() => { setShowLogin(false); setShowHome(true); }} onRegister={() => { setShowLogin(false); setShowRegistration(true); }} onOpenPortal={openPortal} onNavigateHome={navigateHomeSection} />;
  }

  if (showHome) {
    return <HomePage onOpenPortal={openPortal} onOpenLogin={() => { setShowHome(false); setShowLogin(true); }} />;
  }

  if (role === 'STUDENT' && ['map', 'lessons', 'cat', 'cat-result', 'result', 'assignments', 'progress', 'tasks', 'homework', 'cat-progress', 'review', 'review-3min', 'scanner', 'scan', 'chat', 'tutor', 'companion', 'notebook', 'notes', 'profile'].includes(activeTab)) {
    return <div className="student-profile-host"><RemoteView role={role} activeTab={activeTab} onNavigate={setActiveTab} /></div>;
  }

  if (role === 'TEACHER' && ['bank', 'questions', 'question-bank', 'assistant', 'ai', 'tutor', 'tro-ly', 'classes', 'assign', 'assignment', 'lop-hoc', 'library', 'media', 'tu-lieu', 'heatmap', 'report', 'reports', 'bao-cao', 'tong-quan'].includes(activeTab)) {
    return <div className="student-profile-host"><RemoteView role={role} activeTab={activeTab} onNavigate={setActiveTab} /></div>;
  }

  if (role === 'ADMIN' && ['users', 'rbac', 'tai-khoan', 'monitor', 'system', 'giam-sat', 'health', 'audit', 'logs', 'nhat-ky', 'guardrails', 'an-toan', 'safety'].includes(activeTab)) {
    return <div className="student-profile-host"><RemoteView role={role} activeTab={activeTab} onNavigate={setActiveTab} /></div>;
  }
>>>>>>> ed48c28f4f4389857470c8a511c1743982f658b8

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

<<<<<<< HEAD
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
=======
        {/* DYNAMIC NAV MENU ACCORDING TO ROLE */}
        <nav className="nav-menu">
          {role === 'STUDENT' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
                onClick={() => setActiveTab('map')}
              >
                <Compass size={18} /> Cây Tri Thức Đổi Màu
              </button>
              <button 
                className={`nav-item ${activeTab === 'cat' ? 'active' : ''}`}
                onClick={() => setActiveTab('cat')}
              >
                <BrainCircuit size={18} /> Kiểm Tra Thích Ứng (CAT)
              </button>
              <button 
                className={`nav-item ${activeTab === 'scanner' ? 'active' : ''}`}
                onClick={() => setActiveTab('scanner')}
              >
                <Camera size={18} /> Quét Ảnh Tư Liệu (RAG)
              </button>
              <button 
                className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
                onClick={() => setActiveTab('chat')}
              >
                <MessageSquare size={18} /> Trợ Lý & Nhập Vai AI
              </button>
              <button className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
                <UserRound size={18} /> Hồ sơ & bảo mật
              </button>
            </>
          )}

          {role === 'TEACHER' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'assistant' ? 'active' : ''}`}
                onClick={() => setActiveTab('assistant')}
              >
                <Sparkles size={18} /> Trợ Lý Sư Phạm (AI)
              </button>
              <button 
                className={`nav-item ${activeTab === 'dag' ? 'active' : ''}`}
                onClick={() => setActiveTab('dag')}
              >
                <Layers size={18} /> Quản Lý Cây Sự Kiện (DAG)
              </button>
              <button 
                className={`nav-item ${activeTab === 'bank' ? 'active' : ''}`}
                onClick={() => setActiveTab('bank')}
              >
                <BookOpen size={18} /> Ngân Hàng Câu Hỏi IRT
              </button>
              <button 
                className={`nav-item ${activeTab === 'heatmap' ? 'active' : ''}`}
                onClick={() => setActiveTab('heatmap')}
              >
                <BarChart3 size={18} /> Heatmap Độ Hiểu Bài Của Lớp
              </button>
              <button 
                className={`nav-item ${activeTab === 'classes' || activeTab === 'assign' ? 'active' : ''}`}
                onClick={() => setActiveTab('classes')}
              >
                <Send size={18} /> Lớp Học & Giao Bài
              </button>
              <button 
                className={`nav-item ${activeTab === 'library' || activeTab === 'media' ? 'active' : ''}`}
                onClick={() => setActiveTab('library')}
              >
                <Camera size={18} /> Thư Viện Tư Liệu
              </button>
            </>
          )}

          {role === 'ADMIN' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'monitor' || activeTab === 'system' ? 'active' : ''}`}
                onClick={() => setActiveTab('monitor')}
              >
                <Activity size={18} /> Giám Sát Hệ Thống
              </button>
              <button 
                className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={18} /> Quản Lý Người Dùng & RBAC
              </button>
              <button 
                className={`nav-item ${activeTab === 'audit' ? 'active' : ''}`}
                onClick={() => setActiveTab('audit')}
              >
                <BarChart3 size={18} /> Nhật Ký Hệ Thống (Audit Logs)
              </button>
              <button 
                className={`nav-item ${activeTab === 'guardrails' ? 'active' : ''}`}
                onClick={() => setActiveTab('guardrails')}
              >
                <ShieldAlert size={18} /> Hàng Rào Dữ Liệu Guardrails
              </button>
            </>
          )}
        </nav>

        {/* USER PROFILE INFO */}
        <div className="user-profile-strip">
          <div className="avatar" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {role === 'STUDENT' ? 'Nguyễn Văn Hùng' : (role === 'TEACHER' ? 'Cô Trần Thị Thu Hà' : 'Quản Trị Viên PTIT')}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {role === 'STUDENT' ? 'Học sinh Lớp 12A1' : (role === 'TEACHER' ? 'Giáo viên Lịch sử' : 'Super Admin')}
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="main-content">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="shell-home-button" onClick={() => setShowHome(true)}>Trang chủ</button>
            <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              {role === 'STUDENT' && 'PHÂN HỆ HỌC SINH (STUDENT PORTAL)'}
              {role === 'TEACHER' && 'PHÂN HỆ GIÁO VIÊN (TEACHER STUDIO)'}
              {role === 'ADMIN' && 'PHÂN HỆ QUẢN TRỊ VIÊN (ADMIN CONSOLE)'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#10b981' }}>
              
              <ServiceStatus label="Core API" url={import.meta.env.VITE_CORE_API_URL || 'http://localhost:8000'} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#38bdf8' }}>
              
              <ServiceStatus label="AI Engine" url={import.meta.env.VITE_AI_ENGINE_URL || 'http://localhost:8001'} />
            </div>
          </div>
        </header>

        <section className="page-body">
          <RemoteView role={role} activeTab={activeTab} />
        </section>
      </main>
    </div>
  );
>>>>>>> ed48c28f4f4389857470c8a511c1743982f658b8
}

