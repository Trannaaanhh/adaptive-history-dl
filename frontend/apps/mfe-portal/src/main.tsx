import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './PortalApp';
import StandaloneRemote from '../../shell/src/components/StandaloneRemote';
import '../../shell/src/index.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<StandaloneRemote App={App} role="STUDENT" initialTab="dashboard"/>);
