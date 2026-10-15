import { useState } from 'react';
import type { UserRole } from '@adaptive-history/shared-types';
import { RemoteView } from './RemoteView';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import './pages/ProfileHost.css';

type TabItem = { label: string; tab: string };

const tabsByRole: Record<UserRole, TabItem[]> = {
  STUDENT: [
    { label: 'Trang chủ', tab: 'home' },
    { label: 'Bản đồ tri thức', tab: 'map' },
    { label: 'Bài học', tab: 'lessons' },
    { label: 'Bài tập', tab: 'cat' },
    { label: 'Gia sư', tab: 'chat' },
    { label: 'Sổ tay', tab: 'notebook' },
  ],
  TEACHER: [
    { label: 'Trang chủ', tab: 'home' },
    { label: 'Báo cáo', tab: 'heatmap' },
    { label: 'Sự kiện', tab: 'dag' },
    { label: 'Câu hỏi', tab: 'bank' },
    { label: 'Lớp học', tab: 'classes' },
    { label: 'Tư liệu', tab: 'library' },
  ],
  ADMIN: [
    { label: 'Trang chủ', tab: 'home' },
    { label: 'Người dùng', tab: 'users' },
    { label: 'Giám sát', tab: 'monitor' },
    { label: 'Nhật ký', tab: 'audit' },
    { label: 'An toàn', tab: 'guardrails' },
  ],
};

const initialTopicId = new URLSearchParams(window.location.search).get('topicId')?.trim();

export default function App() {
  const [role, setRole] = useState<UserRole>(initialTopicId ? 'STUDENT' : 'TEACHER');
  const [activeTab, setActiveTab] = useState(initialTopicId ? 'lessons' : 'dag');
  const [showHome, setShowHome] = useState(!initialTopicId);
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

  const chooseRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setActiveTab(nextRole === 'STUDENT' ? 'map' : nextRole === 'TEACHER' ? 'dag' : 'users');
    setShowHome(false);
    setShowLogin(false);
    setShowRegistration(false);
  };

  const chooseTab = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'home') setShowHome(true);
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

  const supportedTabs: Record<UserRole, string[]> = {
    STUDENT: ['map', 'lessons', 'cat', 'cat-result', 'result', 'assignments', 'progress', 'tasks', 'homework', 'cat-progress', 'review', 'review-3min', 'scanner', 'scan', 'chat', 'tutor', 'companion', 'notebook', 'notes', 'profile'],
    TEACHER: ['dag', 'editor', 'bank', 'questions', 'question-bank', 'assistant', 'ai', 'tutor', 'tro-ly', 'classes', 'assign', 'assignment', 'lop-hoc', 'library', 'media', 'tu-lieu', 'heatmap', 'report', 'reports', 'bao-cao', 'tong-quan'],
    ADMIN: ['users', 'rbac', 'tai-khoan', 'monitor', 'system', 'giam-sat', 'health', 'audit', 'logs', 'nhat-ky', 'guardrails', 'an-toan', 'safety'],
  };
  const selectedTab = tabsByRole[role].find((item) => item.tab === activeTab);
  const canLoadRemote = supportedTabs[role].includes(activeTab);

  return <div className="history-shell">
    <header className="history-shell-banner">
      <div className="history-shell-banner__copy">
        <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
        <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
        <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
      </div>
      <div className="history-shell-role-switcher" role="group" aria-label="Chuyển vai trò">
        {([['STUDENT', 'Học Sinh'], ['TEACHER', 'Giáo Viên'], ['ADMIN', 'Quản Trị']] as const).map(([value, label]) =>
          <button key={value} type="button" className={role === value ? 'is-active' : ''} onClick={() => chooseRole(value)} aria-pressed={role === value}>{label}</button>)}
      </div>
    </header>

    <nav className="history-shell-tabs" aria-label="Điều hướng cổng">
      <div className="history-shell-tabs__inner">
        {tabsByRole[role].map((item) => <button
          key={item.tab}
          type="button"
          className={activeTab === item.tab ? 'is-active' : ''}
          onClick={() => chooseTab(item.tab)}
          aria-current={activeTab === item.tab ? 'page' : undefined}
        >{item.label}</button>)}
      </div>
    </nav>

    <main className="history-shell-main">
      {role === 'STUDENT' && activeTab === 'map'
        ? <p className="history-shell-breadcrumb"><button type="button" onClick={() => chooseTab('home')}>Trang chủ</button><span>/</span>Cổng học sinh<span>/</span>Bản đồ tri thức của Minh Anh</p>
        : <p className="history-shell-breadcrumb">Cổng {role === 'STUDENT' ? 'học sinh' : role === 'TEACHER' ? 'giáo viên' : 'quản trị'} <span>/</span> {selectedTab?.label ?? 'Sắp có'}</p>}
      <section className="history-shell-content" aria-label={selectedTab?.label ?? 'Nội dung cổng'}>
        {canLoadRemote
          ? <RemoteView role={role} activeTab={activeTab} onNavigate={setActiveTab} />
          : <div className="history-shell-coming-soon" role="status">Sắp có</div>}
      </section>
    </main>

    <footer className="history-shell-footer">
      <div className="history-shell-footer__inner">
        <div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p></div>
        <p className="history-shell-footer__tagline">Ba cổng • Một hành trình tri thức</p>
      </div>
    </footer>
  </div>;
}
