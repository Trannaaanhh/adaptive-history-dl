import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import TeacherApp from './TeacherApp';
import { tokenStorage } from '@adaptive-history/shared-types';
import '../../shell/src/index.css';

function TeacherPortal() {
  const readTab = () => {
    const searchTab = new URLSearchParams(window.location.search).get('tab');
    if (searchTab) {
      if (searchTab === 'dag' || searchTab === 'drag') return 'drag';
      if (searchTab === 'classes' || searchTab === 'report') return 'report';
      return searchTab;
    }
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/drag') || path.includes('/su-kien') || path.includes('/dag') || path.includes('/editor')) {
      return 'drag';
    }
    if (path.includes('/questions') || path.includes('/cau-hoi')) {
      return 'questions';
    }
    if (path.includes('/assignments') || path.includes('/assign') || path.includes('/lop-hoc')) {
      return 'assignments';
    }
    if (path.includes('/ai-assistant') || path.includes('/tro-ly')) {
      return 'ai-assistant';
    }
    if (path.includes('/media') || path.includes('/tu-lieu')) {
      return 'media';
    }
    if (path.includes('/report') || path.includes('/bao-cao')) {
      return 'report';
    }
    return 'report';
  };

  const [activeTab, setActiveTab] = useState(readTab);

  useEffect(() => {
    const handleHistory = () => { setActiveTab(readTab()); window.scrollTo(0, 0); };
    window.addEventListener('popstate', handleHistory);
    return () => window.removeEventListener('popstate', handleHistory);
  }, []);

  const navigate = (tab: string) => {
    if (tab === 'home') { window.location.assign('/'); return; }
    const targetTab = tab === 'dag' ? 'drag' : tab === 'classes' ? 'report' : tab;
    const cleanUrl = `/teacher/${targetTab}`;
    window.history.pushState({}, '', cleanUrl);
    setActiveTab(targetTab);
    window.scrollTo(0, 0);
  };

  return <TeacherApp role="TEACHER" activeTab={activeTab} onNavigate={navigate} currentUser={tokenStorage.getUser() ?? undefined} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TeacherPortal />
  </React.StrictMode>
);
