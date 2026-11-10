import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import {SchoolDashboard,StudentClassesPage} from '../../shell/src/components/SchoolWorkspace';
import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import React,{lazy,Suspense} from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';

const ProfileSecurityPage=lazy(()=>import('./LiveProfilePage'));
const KnowledgeMapPage=lazy(()=>import('./LiveKnowledgeMapPage'));
const LessonDetailPage=lazy(()=>import('./LiveLearningPage'));
const CatExamPage=lazy(()=>import('./CatExamPage'));
const CatResultPage=lazy(()=>import('./CatResultPage'));
const ReviewThreeMinPage=lazy(()=>import('./LiveReviewPage'));
const LiveServicePage=lazy(()=>import('./LiveServicePage'));
const LiveLearningPage=lazy(()=>import('./LiveLearningPage'));
const LiveBattlePage=lazy(()=>import('./LiveBattlePage'));
const LiveCampaignPage=lazy(()=>import('./LiveCampaignPage'));
const ParentWorkspace=lazy(()=>import('./ParentWorkspace'));
const StudentTodayPage=lazy(()=>import('./StudentTodayPage'));
const StudentExplorePage=lazy(()=>import('./StudentExplorePage'));
const StudentReviewPage=lazy(()=>import('./StudentReviewPage'));
const StudentClassHub=lazy(()=>import('./StudentClassHub'));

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

export default function PortalApp(props:Partial<RemoteAppProps>){return <HistoryRouteContext.Provider value={props.activeTab||'dashboard'}><div data-active-tab={props.activeTab||'dashboard'}><Suspense fallback={<WorkflowFrame role={props.role||'STUDENT'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><PortalRoutes {...props}/></Suspense></div></HistoryRouteContext.Provider>;}
