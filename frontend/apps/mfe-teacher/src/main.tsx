import React from 'react';
import ReactDOM from 'react-dom/client';
import TeacherApp from './TeacherApp';
import StandaloneRemote from '../../shell/src/components/StandaloneRemote';
import '../../shell/src/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StandaloneRemote App={TeacherApp} role="TEACHER" initialTab="dashboard"/>
  </React.StrictMode>
);
