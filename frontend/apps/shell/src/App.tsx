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
import './pages/ProfileHost.css';

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => tokenStorage.getUser());
  const [role, setRole] = useState<UserRole>(() => currentUser?.role || 'STUDENT');
  const [activeTab, setActiveTab] = useState<string>('map');
  const [showHome, setShowHome] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);

  // Sync role if currentUser changes
  useEffect(() => {
    if (currentUser?.role) {
      setRole(currentUser.role);
    }
  }, [currentUser]);

  const openPortal = (nextRole: UserRole) => {
    // Cập nhật session user nếu có
    const user = tokenStorage.getUser();
    if (user) {
      setCurrentUser(user);
      setRole(user.role);
    } else {
      setRole(nextRole);
    }
    setActiveTab(nextRole === 'STUDENT' ? 'map' : nextRole === 'TEACHER' ? 'dag' : 'users');
    setShowLogin(false);
    setShowRegistration(false);
    setShowHome(false);
  };

  const handleLogout = async () => {
    await authApi.logout();
    tokenStorage.clearSession();
    setCurrentUser(null);
    setRole('STUDENT');
    setShowHome(true);
    setShowLogin(false);
    setShowRegistration(false);
  };

  const handleNavigate = (tab: string) => {
    if (tab === 'home') {
      setShowHome(true);
      setShowLogin(false);
      setShowRegistration(false);
    } else if (tab === 'login') {
      setShowHome(false);
      setShowLogin(true);
      setShowRegistration(false);
    } else if (tab === 'register') {
      setShowHome(false);
      setShowLogin(false);
      setShowRegistration(true);
    } else if (tab === 'logout') {
      handleLogout();
    } else {
      setActiveTab(tab);
    }
  };

  const navigateHomeSection = (section: string) => {
    setShowRegistration(false);
    setShowLogin(false);
    setShowHome(true);
    window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  if (showRegistration) {
    return (
      <RegistrationPage 
        onHome={() => { setShowRegistration(false); setShowHome(true); }} 
        onLogin={() => { setShowRegistration(false); setShowLogin(true); }} 
        onOpenPortal={openPortal} 
        onNavigateHome={navigateHomeSection} 
      />
    );
  }

  if (showLogin) {
    return (
      <LoginPage 
        onHome={() => { setShowLogin(false); setShowHome(true); }} 
        onRegister={() => { setShowLogin(false); setShowRegistration(true); }} 
        onOpenPortal={openPortal} 
        onNavigateHome={navigateHomeSection} 
      />
    );
  }

  if (showHome) {
    return (
      <HomePage 
        onOpenPortal={openPortal} 
        onOpenLogin={() => { setShowHome(false); setShowLogin(true); }} 
      />
    );
  }

  // Render các Remote Micro-Frontends với Floating Session Bar
  const isStudentPortal = role === 'STUDENT' && ['map', 'lessons', 'cat', 'cat-result', 'result', 'assignments', 'progress', 'tasks', 'homework', 'cat-progress', 'review', 'review-3min', 'scanner', 'scan', 'chat', 'tutor', 'companion', 'notebook', 'notes', 'profile'].includes(activeTab);
  const isTeacherPortal = role === 'TEACHER' && ['bank', 'questions', 'question-bank', 'assistant', 'ai', 'ai-assistant', 'tutor', 'tro-ly', 'classes', 'overview', 'assignments', 'assign', 'assignment', 'lop-hoc', 'library', 'media', 'tu-lieu', 'heatmap', 'report', 'reports', 'bao-cao', 'tong-quan'].includes(activeTab);
  const isAdminPortal = role === 'ADMIN' && ['users', 'rbac', 'tai-khoan', 'monitor', 'system', 'giam-sat', 'health', 'audit', 'logs', 'nhat-ky', 'guardrails', 'an-toan', 'safety'].includes(activeTab);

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
              onClick={() => { setRole('TEACHER'); setActiveTab('dag'); }}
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
