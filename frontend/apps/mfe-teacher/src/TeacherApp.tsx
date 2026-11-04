import AssistantPage from '../../mfe-portal/src/AssistantPage';
import {SchoolDashboard,TeacherClassesPage,ExplorePage} from '../../shell/src/components/SchoolWorkspace';
import SchoolAssignmentsPage from './SchoolAssignmentsPage';
import StaffWorkspaces,{SharedDraftSubmissions} from './StaffWorkspaces';
import ProfilePage from '../../mfe-portal/src/LiveProfilePage';
import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import QuestionBankPage from './LiveQuestionBankPage';
import TeacherAiAssistantPage from './DocumentStudioPage';
import TeacherClassAssignmentPage from './LiveClassPage';
import TeacherMediaLibraryPage from './DocumentStudioPage';
import TeacherClassOverviewPage from './SchoolReportsPage';
import TeacherKnowledgeGraphPage from './TeacherKnowledgeGraphPage';
import CampaignEditorPage from './CampaignEditorPage';

function TeacherRoutes({
  role = 'TEACHER',
  activeTab = 'dashboard',
  onNavigate,
  currentUser,
  onLogout, workspace,
}: Partial<RemoteAppProps>) {
  if(workspace==='HOMEROOM_TEACHER'||workspace==='HEAD_OF_DEPARTMENT')return <StaffWorkspaces workspace={workspace} activeTab={activeTab} onNavigate={onNavigate}/>;
  if(activeTab==='assistant-chat'||activeTab==='voice-assistant')return <AssistantPage role="TEACHER" onNavigate={onNavigate}/>;
  if(activeTab==='dashboard')return <SchoolDashboard role="TEACHER" onNavigate={onNavigate}/>;
  if(activeTab==='shared-drafts')return <SharedDraftSubmissions onNavigate={onNavigate}/>;
  if(activeTab==='classes')return <TeacherClassesPage onNavigate={onNavigate}/>;
  if(activeTab==='assignments')return <SchoolAssignmentsPage onNavigate={onNavigate}/>;
  if(activeTab==='advanced')return <ExplorePage role="TEACHER" onNavigate={onNavigate}/>;
  if(activeTab==='profile')return <ProfilePage role="TEACHER" onNavigate={onNavigate}/>;
  if (role==='TEACHER'&&activeTab==='campaign-editor') return <CampaignEditorPage onNavigate={onNavigate}/>;
  if (
    role === 'TEACHER' &&
    (activeTab === 'classes' ||
      activeTab === 'overview' ||
      activeTab === 'heatmap' ||
      activeTab === 'report' ||
      activeTab === 'reports' ||
      activeTab === 'bao-cao' ||
      activeTab === 'tong-quan')
  ) {
    return <TeacherClassOverviewPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'assignments' ||
      activeTab === 'assign' ||
      activeTab === 'assignment' ||
      activeTab === 'lop-hoc')
  ) {
    return <TeacherClassAssignmentPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'questions' || activeTab === 'bank' || activeTab === 'question-bank')
  ) {
    return <QuestionBankPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'ai-assistant' ||
      activeTab === 'assistant' ||
      activeTab === 'ai' ||
      activeTab === 'tutor' ||
      activeTab === 'tro-ly')
  ) {
    return <TeacherAiAssistantPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'media' || activeTab === 'library' || activeTab === 'tu-lieu')
  ) {
    return <TeacherMediaLibraryPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'dag' ||
      activeTab === 'editor' ||
      activeTab === 'curriculum' ||
      activeTab === 'knowledge-graph' ||
      activeTab === 'cay-su-kien')
  ) {
    return <TeacherKnowledgeGraphPage onNavigate={onNavigate} currentUser={currentUser} />;
  }

  return <TeacherClassOverviewPage onNavigate={onNavigate} />;
}

export default function TeacherApp(props:Partial<RemoteAppProps>){const aliases:Record<string,string>={overview:'reports',heatmap:'reports',report:'reports','bao-cao':'reports',assign:'assignments',assignment:'assignments','lop-hoc':'assignments',questions:'bank','question-bank':'bank',assistant:'ai-assistant',ai:'ai-assistant','tro-ly':'ai-assistant',media:'ai-assistant',library:'ai-assistant',editor:'dag',curriculum:'dag','knowledge-graph':'dag','cay-su-kien':'dag'};const tab=aliases[props.activeTab||'']||props.activeTab||'dashboard';return <HistoryRouteContext.Provider value={tab}><div data-active-tab={tab}><TeacherRoutes {...props} activeTab={tab}/></div></HistoryRouteContext.Provider>;}
