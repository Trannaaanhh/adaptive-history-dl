import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import TeacherApp from './TeacherApp';
import { tokenStorage } from '@adaptive-history/shared-types';

function TeacherPortal() {
  const readTab = () => new URLSearchParams(window.location.search).get('tab') || 'classes';
  const [activeTab, setActiveTab] = useState(readTab);
  useEffect(() => {
    const handleHistory = () => { setActiveTab(readTab()); window.scrollTo(0, 0); };
    window.addEventListener('popstate', handleHistory);
    return () => window.removeEventListener('popstate', handleHistory);
  }, []);
  const navigate = (tab: string) => {
    if (tab === 'home') { window.location.assign('/'); return; }
    const url = new URL(window.location.href);
    if (tab === 'classes') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.pushState({}, '', url);
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };
  return <TeacherApp role="TEACHER" activeTab={activeTab} onNavigate={navigate} currentUser={tokenStorage.getUser() ?? undefined} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TeacherPortal />
  </React.StrictMode>
);
