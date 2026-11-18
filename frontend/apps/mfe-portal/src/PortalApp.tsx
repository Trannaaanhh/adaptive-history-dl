import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import {SchoolDashboard,StudentClassesPage} from '../../shell/src/components/SchoolWorkspace';
import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import React,{lazy,Suspense} from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';

const ProfileSecurityPage=lazy(()=>import('./LiveProfilePage'));
const KnowledgeMapPage=lazy(()=>import('./LiveKnowledgeMapPage'));
const LessonDetailPage=lazy(()=>import('./LiveLearningPage'));
const CatResultPage=lazy(()=>import('./CatResultPage'));
const ReviewThreeMinPage=lazy(()=>import('./LiveReviewPage'));
const LiveServicePage=lazy(()=>import('./LiveServicePage'));
const LiveLearningPage=lazy(()=>import('./LiveLearningPage'));
const LiveBattlePage=lazy(()=>import('./LiveBattlePage'));
const ParentWorkspace=lazy(()=>import('./ParentWorkspace'));
const StudentTodayPage=lazy(()=>import('./StudentTodayPage'));
const StudentExplorePage=lazy(()=>import('./StudentExplorePage'));
const StudentReviewPage=lazy(()=>import('./StudentReviewPage'));
const StudentClassHub=lazy(()=>import('./StudentClassHub'));

function PortalRoutes({role='STUDENT',workspace,activeTab='dashboard',onNavigate}: Partial<RemoteAppProps>) {
const scope=workspace||(role==='TEACHER'?'SUBJECT_TEACHER':role);
const policy=useData<{available_roles:{code:string;features:Record<string,boolean>}[]}>('/api/v1/auth/my-roles');
React.useEffect(()=>{const refresh=()=>policy.refresh();addEventListener('ah-permissions-changed',refresh);addEventListener('focus',refresh);return()=>{removeEventListener('ah-permissions-changed',refresh);removeEventListener('focus',refresh);};},[]);
const family=activeTab.startsWith('parent-')||(scope==='PARENT'&&activeTab==='dashboard');
const feature=family?'family':['cat','cat-result','result'].includes(activeTab)?'cat':
  ['scanner','scan'].includes(activeTab)?'scanner':['chat','tutor','companion'].includes(activeTab)?'assistant':
  ['assignments','progress','tasks','homework','cat-progress'].includes(activeTab)?'assignments':
  ['dashboard','profile','my-classes','class-join'].includes(activeTab)?null:'student';
const rights=policy.data?.available_roles.find(r=>r.code===scope)?.features;
if(feature&&rights?.[feature]!==true)return <WorkflowFrame role={role} title="Quyền truy cập chức năng" onNavigate={onNavigate}><Load {...policy}/>{!policy.loading&&!policy.error&&<p role="alert">Chức năng này chưa được cấp cho vai trò đang chọn. Liên hệ quản trị viên để kiểm tra quyền và phạm vi sử dụng.</p>}</WorkflowFrame>;
if(activeTab==='profile')return <ProfileSecurityPage role={role} onNavigate={onNavigate}/>;
if(family)return <ParentWorkspace activeTab={activeTab} onNavigate={onNavigate}/>;
if(activeTab==='dashboard'&&role==='STUDENT')return <StudentTodayPage onNavigate={onNavigate}/>;
if(activeTab==='dashboard')return <SchoolDashboard role="STUDENT" onNavigate={onNavigate}/>;
if(activeTab==='my-classes')return <StudentClassHub onNavigate={onNavigate}/>;
if(activeTab==='class-join')return <StudentClassesPage onNavigate={onNavigate}/>;
if(activeTab==='explore')return <StudentExplorePage onNavigate={onNavigate}/>;
const catView = new URLSearchParams(window.location.search).get('catView');
if (activeTab === 'library') return <LiveLearningPage onNavigate={onNavigate}/>;
if (activeTab === 'battle') return <LiveBattlePage onNavigate={onNavigate}/>;
if (activeTab === 'map' && catView === 'result') return <CatResultPage onNavigate={onNavigate} />;
if (activeTab === 'map') return <KnowledgeMapPage onNavigate={onNavigate} />;
if (activeTab === 'lessons') return <LessonDetailPage onNavigate={onNavigate} />;
if (activeTab === 'cat') return <StudentReviewPage onNavigate={onNavigate} />;
if ((activeTab === 'cat-result' || activeTab === 'result')) return <CatResultPage onNavigate={onNavigate} />;
if ((activeTab === 'assignments' || activeTab === 'progress' || activeTab === 'tasks' || activeTab === 'homework' || activeTab === 'cat-progress')) return <LiveLearningPage view="assignments" onNavigate={onNavigate} />;
if (activeTab === 'review') return <StudentReviewPage onNavigate={onNavigate} />;
if (activeTab === 'review-3min') return <ReviewThreeMinPage onNavigate={onNavigate} />;
if ((activeTab === 'scanner' || activeTab === 'scan')) return <LiveServicePage view="scanner" onNavigate={onNavigate} />;
if ((activeTab === 'chat' || activeTab === 'tutor' || activeTab === 'companion')) return <LiveServicePage view="chat" onNavigate={onNavigate} />;
if ((activeTab === 'notebook' || activeTab === 'notes')) return <LiveLearningPage view="notebook" onNavigate={onNavigate} />;
return <div data-remote="mfe-portal">Tính năng này sẽ được phát triển ở các tuần tiếp theo.</div>;
}

export default function PortalApp(props:Partial<RemoteAppProps>){
 const tab=['self-library','campaign'].includes(props.activeTab||'')?'library':props.activeTab||'dashboard';
 return <HistoryRouteContext.Provider value={tab}><div data-active-tab={tab}><Suspense fallback={<WorkflowFrame role={props.role||'STUDENT'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><PortalRoutes {...props} activeTab={tab}/></Suspense></div></HistoryRouteContext.Provider>;
}
