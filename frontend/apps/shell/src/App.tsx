import React, { useState, useEffect } from 'react';
import { RemoteView, ServiceStatus } from './RemoteView';
import { 
  Compass, BookOpen, BrainCircuit, Camera, MessageSquare, 
  Layers, Users, ShieldAlert, BarChart3, CheckCircle2, 
  Flame, Sparkles, Send, Award, UserRound, Activity, LogOut, Home, KeyRound
} from 'lucide-react';

import type { UserRole, AuthUser } from '@adaptive-history/shared-types';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import { authApi, tokenStorage } from './services/apiClient';
import { portalRoute, readShellRoute, resolveShellRoute, shellRouteUrl, type ShellRoute } from './routing';
import './pages/ProfileHost.css';

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => tokenStorage.getUser());
  const [initialRoute] = useState(() => resolveShellRoute(window.location, currentUser));
  const [role, setRole] = useState<UserRole>(() => currentUser?.role || 'STUDENT');
  const [activeTab, setActiveTab] = useState(initialRoute.page === 'portal' ? initialRoute.tab : 'map');
  const [showHome, setShowHome] = useState(initialRoute.page === 'home');
  const [showLogin, setShowLogin] = useState(initialRoute.page === 'login');
  const [showRegistration, setShowRegistration] = useState(initialRoute.page === 'register');

  const [loginNotice, setLoginNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [targetLoginRole, setTargetLoginRole] = useState<UserRole | null>(initialRoute.page === 'login' ? initialRoute.targetRole ?? null : null);

  const applyRoute = (route: ShellRoute, user: AuthUser | null, history: 'push' | 'replace' | null = 'push') => {
    setCurrentUser(user);
    setRole(user?.role ?? 'STUDENT');
    setShowHome(route.page === 'home');
    setShowLogin(route.page === 'login');
    setShowRegistration(route.page === 'register');
    setTargetLoginRole(route.page === 'login' ? route.targetRole ?? null : null);
    if (route.page === 'portal') setActiveTab(route.tab);
    if (history) {
      const url = shellRouteUrl(route, window.location.search);
      const currentUrl = window.location.pathname + window.location.search + window.location.hash;
      if (url !== currentUrl) window.history[history === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    }
  };

  // Restore every portal from the URL using the authenticated account's role.
  useEffect(() => {
    const restoreLocation = () => {
      const user = tokenStorage.getUser();
      const requested = readShellRoute(window.location);
      const route = resolveShellRoute(window.location, user);
      // Preserve a protected deep link while the visitor signs in.
      applyRoute(route, user, !user && requested.page === 'portal' ? null : 'replace');
    };
    restoreLocation();
    window.addEventListener('popstate', restoreLocation);
    return () => window.removeEventListener('popstate', restoreLocation);
  }, []);

  const openPortal = (targetRole: UserRole) => {
    // Cập nhật session user nếu có từ storage
    const user = tokenStorage.getUser();
    if (!user) {
      // BẮT BUỘC ĐĂNG NHẬP: Chưa đăng nhập tuyệt đối không được vào cổng chức năng!
      const roleLabel = targetRole === 'TEACHER' ? 'Giáo viên' : targetRole === 'ADMIN' ? 'Quản trị viên' : 'Học sinh';
      setLoginNotice({
        text: `⚠️ Bắt buộc đăng nhập: Bạn cần đăng nhập tài khoản ${roleLabel} để truy cập không gian chức năng này.`,
        isError: true
      });
      applyRoute({ page: 'login', targetRole }, null);
      return;
    }

    // Đã đăng nhập: Kiểm tra phân quyền RBAC nghiêm ngặt
    if (user.role !== targetRole) {
      const userRoleLabel = user.role === 'TEACHER' ? 'Giáo viên' : user.role === 'ADMIN' ? 'Quản trị viên' : 'Học sinh';
      const targetRoleLabel = targetRole === 'TEACHER' ? 'Giáo viên' : targetRole === 'ADMIN' ? 'Quản trị viên' : 'Học sinh';
      alert(`⚠️ Truy cập bị từ chối (RBAC): Bạn đang đăng nhập tài khoản [${userRoleLabel} - ${user.full_name}]. Không thể truy cập cổng [${targetRoleLabel}]. Vui lòng đăng xuất và đăng nhập tài khoản ${targetRoleLabel}.`);
      return;
    }

    // Xác thực thành công đúng vai trò
    const requested = readShellRoute(window.location);
    applyRoute(requested.page === 'portal' && requested.role === user.role ? requested : portalRoute(user.role), user);
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Local sign-out must still complete when the API is unavailable.
    }
    tokenStorage.clearSession();
    setLoginNotice(null);
    applyRoute({ page: 'home' }, null, 'replace');
  };

  const handleNavigate = (tab: string) => {
    const user = tokenStorage.getUser();
    if (tab === 'home') {
      applyRoute({ page: 'home' }, user);
    } else if (tab === 'login') {
      applyRoute({ page: 'login' }, user);
    } else if (tab === 'register') {
      applyRoute({ page: 'register' }, user);
    } else if (tab === 'logout') {
      handleLogout();
    } else {
      applyRoute(user ? portalRoute(user.role, tab) : { page: 'login' }, user);
    }
  };

  const navigateHomeSection = (section: string) => {
    handleNavigate('home');
    window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  if (showRegistration) {
    return (
      <RegistrationPage 
        onHome={() => handleNavigate('home')}
        onLogin={() => handleNavigate('login')}
        onOpenPortal={openPortal} 
        onNavigateHome={navigateHomeSection} 
      />
    );
  }

  if (showLogin) {
    return (
      <LoginPage 
        onHome={() => handleNavigate('home')}
        onRegister={() => handleNavigate('register')}
        onOpenPortal={openPortal} 
        onNavigateHome={navigateHomeSection} 
        initialNotice={loginNotice}
        targetRole={targetLoginRole}
      />
    );
  }

  if (showHome) {
    return (
      <HomePage 
        onOpenPortal={openPortal} 
        onOpenLogin={() => handleNavigate('login')}
      />
    );
  }

  // Bảo vệ: Nếu chưa đăng nhập mà không ở trang Home/Register thì bắt buộc chuyển sang Login
  if (!currentUser) {
    return (
      <LoginPage 
        onHome={() => handleNavigate('home')}
        onRegister={() => handleNavigate('register')}
        onOpenPortal={openPortal} 
        onNavigateHome={navigateHomeSection} 
        initialNotice={{ text: '⚠️ Bạn chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.', isError: true }}
      />
    );
  }

  // Render các Remote Micro-Frontends với Floating Session Bar
  const isStudentPortal = role === 'STUDENT';
  const isTeacherPortal = role === 'TEACHER';
  const isAdminPortal = role === 'ADMIN';

  if (isStudentPortal || isTeacherPortal || isAdminPortal) {
    return (
      <div className="student-profile-host" style={{ position: 'relative' }}>
        {/* Floating Quick Action Bar */}
        <div style={{
          position: 'fixed',
          bottom: 16,
          right: 20,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(255, 253, 249, 0.95)',
          backdropFilter: 'blur(8px)',
          border: '1px solid #b84037',
          borderRadius: 24,
          padding: '6px 14px',
          boxShadow: '0 4px 18px rgba(0,0,0,0.18)',
          fontSize: 12,
          color: '#4a3f35'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#7c1c1c' }}>
            <span style={{
              display: 'inline-block',
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#16a34a'
            }} />
            <span>{currentUser ? currentUser.full_name : `Demo ${role}`}</span>
            <span style={{
              background: '#fef3c7',
              color: '#92400e',
              padding: '2px 6px',
              borderRadius: 6,
              fontSize: 10,
              border: '1px solid #fde68a'
            }}>
              {role}
            </span>
          </div>

          <button
            onClick={() => handleNavigate('home')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              border: 'none',
              background: 'transparent',
              color: '#665b53',
              cursor: 'pointer',
              fontWeight: 600,
              padding: '4px 6px'
            }}
            title="Quay lại Trang Chủ"
          >
            <Home size={14} /> Trang chủ
          </button>

          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              border: 'none',
              background: '#fee2e2',
              color: '#991b1b',
              borderRadius: 12,
              padding: '4px 10px',
              cursor: 'pointer',
              fontWeight: 700
            }}
            title="Đăng xuất khỏi hệ thống"
          >
            <LogOut size={13} /> Đăng xuất
          </button>
        </div>

        <RemoteView 
          role={role} 
          activeTab={activeTab} 
          onNavigate={handleNavigate} 
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      </div>
    );
  }

  return (
    <div className="shell-container">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        <div className="brand-badge">
          <div className="brand-logo-box">LS</div>
          <div>
            <div className="brand-title">Lịch Sử Thích Ứng</div>
            <div className="brand-subtitle">PTIT Deep Learning LMS</div>
          </div>
        </div>

        {/* ROLE SWITCHER */}
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: 6, fontWeight: 700 }}>
            CHUYỂN VAI TRÒ DEMO (3 ACTORS)
          </div>
          <div className="role-switcher">
            <button 
              className={`role-tab-btn ${role === 'STUDENT' ? 'active' : ''}`}
              onClick={() => { setRole('STUDENT'); setActiveTab('map'); }}
            >
              Học Sinh
            </button>
            <button 
              className={`role-tab-btn ${role === 'TEACHER' ? 'active' : ''}`}
              onClick={() => { setRole('TEACHER'); setActiveTab('classes'); }}
            >
              Giáo Viên
            </button>
            <button 
              className={`role-tab-btn ${role === 'ADMIN' ? 'active' : ''}`}
              onClick={() => { setRole('ADMIN'); setActiveTab('users'); }}
            >
              Quản Trị
            </button>
          </div>
        </div>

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
                <MessageSquare size={18} /> Trợ Lý AI Lịch Sử
              </button>
            </>
          )}

          {role === 'TEACHER' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'dag' ? 'active' : ''}`}
                onClick={() => setActiveTab('dag')}
              >
                <Layers size={18} /> Cây Sự Kiện Lịch Sử
              </button>
              <button 
                className={`nav-item ${activeTab === 'bank' ? 'active' : ''}`}
                onClick={() => setActiveTab('bank')}
              >
                <BookOpen size={18} /> Ngân Hàng Câu Hỏi IRT
              </button>
              <button 
                className={`nav-item ${activeTab === 'classes' ? 'active' : ''}`}
                onClick={() => setActiveTab('classes')}
              >
                <Users size={18} /> Quản Lý Lớp Học
              </button>
              <button 
                className={`nav-item ${activeTab === 'assistant' ? 'active' : ''}`}
                onClick={() => setActiveTab('assistant')}
              >
                <Sparkles size={18} /> Trợ Lý Sư Phạm GenAI
              </button>
            </>
          )}

          {role === 'ADMIN' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={18} /> Tài Khoản &amp; Phân Quyền
              </button>
              <button 
                className={`nav-item ${activeTab === 'guardrails' ? 'active' : ''}`}
                onClick={() => setActiveTab('guardrails')}
              >
                <ShieldAlert size={18} /> An Toàn Dữ Liệu Lịch Sử
              </button>
              <button 
                className={`nav-item ${activeTab === 'monitor' ? 'active' : ''}`}
                onClick={() => setActiveTab('monitor')}
              >
                <Activity size={18} /> Giám Sát Hệ Thống
              </button>
              <button 
                className={`nav-item ${activeTab === 'audit' ? 'active' : ''}`}
                onClick={() => setActiveTab('audit')}
              >
                <BarChart3 size={18} /> Nhật Ký Hệ Thống
              </button>
            </>
          )}
        </nav>

        {/* BOTTOM USER & LOGOUT */}
        <div style={{ marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.8rem', color: '#fff', fontWeight: 600 }}>
              {currentUser ? currentUser.full_name : 'Khách vãng lai'}
            </div>
            <button 
              onClick={handleLogout}
              style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem' }}
              title="Đăng xuất"
            >
              <LogOut size={14} /> Thoát
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="main-viewport">
        <RemoteView 
          role={role} 
          activeTab={activeTab} 
          onNavigate={handleNavigate} 
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      </main>
    </div>
  );
}
