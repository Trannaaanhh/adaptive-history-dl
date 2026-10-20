import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './TeacherApp';
import '../../shell/src/index.css';
const requestedTab = new URLSearchParams(window.location.search).get('tab');
const activeTab = requestedTab === 'dag' ? 'dag' : 'heatmap';
ReactDOM.createRoot(document.getElementById('root')!).render(<main className="page-body"><App role="TEACHER" activeTab={activeTab} /></main>);
