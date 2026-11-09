import {SchoolDashboard,StudentClassesPage} from '../../shell/src/components/SchoolWorkspace';
import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import ProfileSecurityPage from './LiveProfilePage';
import KnowledgeMapPage from './LiveKnowledgeMapPage';
import LessonDetailPage from './LiveLearningPage';
import CatExamPage from './CatExamPage';
import CatResultPage from './CatResultPage';
import ReviewThreeMinPage from './LiveReviewPage';
import LiveServicePage from './LiveServicePage';
import LiveLearningPage from './LiveLearningPage';
import LiveBattlePage from './LiveBattlePage';
import LiveCampaignPage from './LiveCampaignPage';
import ParentWorkspace from './ParentWorkspace';
import StudentTodayPage from './StudentTodayPage';
import StudentExplorePage from './StudentExplorePage';
import StudentReviewPage from './StudentReviewPage';
import StudentClassHub from './StudentClassHub';

function PortalRoutes({role='STUDENT',activeTab='dashboard',onNavigate}: Partial<RemoteAppProps>) {
if(role==='PARENT')return activeTab==='profile'?<ProfileSecurityPage role="PARENT" onNavigate={onNavigate}/>:<ParentWorkspace activeTab={activeTab} onNavigate={onNavigate}/>;
if(activeTab==='dashboard'&&role==='STUDENT')return <StudentTodayPage onNavigate={onNavigate}/>;
if(activeTab==='dashboard')return <SchoolDashboard role="STUDENT" onNavigate={onNavigate}/>;
if(activeTab==='my-classes')return <StudentClassHub onNavigate={onNavigate}/>;
if(activeTab==='class-join')return <StudentClassesPage onNavigate={onNavigate}/>;
if(activeTab==='explore')return <StudentExplorePage onNavigate={onNavigate}/>;
const topicIdFromUrl = new URLSearchParams(window.location.search).get('topicId')?.trim();
const catView = new URLSearchParams(window.location.search).get('catView');
if (role === 'STUDENT' && activeTab === 'library') return <LiveLearningPage onNavigate={onNavigate}/>;
if (role === 'STUDENT' && activeTab === 'battle') return <LiveBattlePage onNavigate={onNavigate}/>;
if (role === 'STUDENT' && activeTab === 'campaign') return <LiveCampaignPage onNavigate={onNavigate}/>;
if (role === 'STUDENT' && activeTab === 'map' && catView === 'exam') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map' && catView === 'result') return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'profile') return <ProfileSecurityPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map') return <KnowledgeMapPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'lessons') return <LessonDetailPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'cat') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'cat-result' || activeTab === 'result')) return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'assignments' || activeTab === 'progress' || activeTab === 'tasks' || activeTab === 'homework' || activeTab === 'cat-progress')) return <LiveLearningPage view="assignments" onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'review') return <StudentReviewPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'review-3min') return <ReviewThreeMinPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'scanner' || activeTab === 'scan')) return <LiveServicePage view="scanner" onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'chat' || activeTab === 'tutor' || activeTab === 'companion')) return <LiveServicePage view="chat" onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'notebook' || activeTab === 'notes')) return <LiveLearningPage view="notebook" onNavigate={onNavigate} />;
return <div data-remote="mfe-portal">Tính năng này sẽ được phát triển ở các tuần tiếp theo.</div>;
}

export default function PortalApp(props:Partial<RemoteAppProps>){return <HistoryRouteContext.Provider value={props.activeTab||'dashboard'}><div data-active-tab={props.activeTab||'dashboard'}><PortalRoutes {...props}/></div></HistoryRouteContext.Provider>;}
