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
  const portalRoute = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const embeddedPortal = portalRoute === '/student'
    ? { title: 'Cổng học sinh', src: '/student/' }
    : portalRoute === '/teacher'
      ? { title: 'Cổng giáo viên', src: '/teacher/?tab=dag' }
      : portalRoute === '/admin'
        ? { title: 'Cổng quản trị viên', src: '/admin/' }
        : null;
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [activeTab, setActiveTab] = useState<string>('map');
  const [showHome, setShowHome] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);

  const openPortal = (nextRole: UserRole) => {
    window.location.assign(`${window.location.origin}/${nextRole.toLowerCase()}`);
  };

  const navigateHomeSection = (section: string) => {
    setShowRegistration(false);
    setShowLogin(false);
    setShowHome(true);
    window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  if (embeddedPortal) {
    return <iframe title={embeddedPortal.title} src={embeddedPortal.src} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, display: 'block' }} />;
  }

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
}

