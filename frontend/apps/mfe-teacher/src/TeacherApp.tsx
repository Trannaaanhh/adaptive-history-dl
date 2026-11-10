import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import AssistantPage from '../../mfe-portal/src/AssistantPage';
import ProfilePage from '../../mfe-portal/src/LiveProfilePage';
import { TeacherClassesPage, ExplorePage } from '../../shell/src/components/SchoolWorkspace';
import { HistoryRouteContext } from '../../shell/src/components/HistoryChrome';

import TimetablePage from './TimetablePage';
import LiveRoomsPage from './LiveRoomsPage';
import SlideStudioPage from './SlideStudioPage';
import TeacherTodayPage from './TeacherTodayPage';
import TeacherLessonPlansPage from './TeacherLessonPlansPage';
import DocumentStudioPage from './DocumentStudioPage';
import QuestionBankPage from './LiveQuestionBankPage';
import SchoolAssignmentsPage from './SchoolAssignmentsPage';
import SchoolReportsPage from './SchoolReportsPage';
import StaffWorkspaces, { SharedDraftSubmissions } from './StaffWorkspaces';
import TeacherKnowledgeGraphPage from './TeacherKnowledgeGraphPage';
import CampaignEditorPage from './CampaignEditorPage';
import './css/TeacherControls.css';

function TeacherRoutes({
  role = 'TEACHER',
  activeTab = 'today',
  onNavigate,
  currentUser,
  onLogout,
  workspace,
}: Partial<RemoteAppProps>) {
  // Không gian chuyên biệt (Chủ nhiệm / Tổ trưởng)
  if (workspace === 'HOMEROOM_TEACHER' || workspace === 'HEAD_OF_DEPARTMENT') {
    return <StaffWorkspaces workspace={workspace} activeTab={activeTab} onNavigate={onNavigate} />;
  }

  // Hồ sơ & Trợ lý cá nhân
  if(activeTab==='timetable')return <TimetablePage onNavigate={onNavigate}/>;
  if(activeTab==='live-rooms')return <LiveRoomsPage onNavigate={onNavigate}/>;
  if(activeTab==='slide-studio')return <SlideStudioPage onNavigate={onNavigate}/>;
  if (activeTab === 'profile') {
    return <ProfilePage role="TEACHER" onNavigate={onNavigate} />;
  }
  if (activeTab === 'assistant-chat' || activeTab === 'voice-assistant') {
    return <AssistantPage role="TEACHER" onNavigate={onNavigate} />;
  }

  // 1. HÔM NAY (Mục 1/5)
  if (
    activeTab === 'today' ||
    activeTab === 'dashboard' ||
    activeTab === 'home' ||
    activeTab === 'hom-nay'
  ) {
    return <TeacherTodayPage onNavigate={onNavigate} />;
  }

  // 2. BÀI GIẢNG (Mục 2/5 - Giáo án, kế hoạch bài dạy, soạn slide, xuất PPT)
  if (
    activeTab === 'lesson-plans' ||
    activeTab === 'plans' ||
    activeTab === 'bai-giang' ||
    activeTab === 'giao-an'
  ) {
    return <TeacherLessonPlansPage onNavigate={onNavigate} />;
  }

  // 3. HỌC LIỆU (Mục 3/5 - Nạp tài liệu nguồn, ngân hàng câu hỏi, đề dùng chung, cây tri thức, chiến dịch)
  if (
    activeTab === 'materials' ||
    activeTab === 'ai-assistant' ||
    activeTab === 'media' ||
    activeTab === 'library' ||
    activeTab === 'tu-lieu' ||
    activeTab === 'hoc-lieu'
  ) {
    return <DocumentStudioPage onNavigate={onNavigate} />;
  }
  if (
    activeTab === 'questions' ||
    activeTab === 'bank' ||
    activeTab === 'question-bank' ||
    activeTab === 'cau-hoi'
  ) {
    return <QuestionBankPage onNavigate={onNavigate} />;
  }
  if (activeTab === 'shared-drafts') {
    return <SharedDraftSubmissions onNavigate={onNavigate} />;
  }
  if (
    activeTab === 'dag' ||
    activeTab === 'drag' ||
    activeTab === 'editor' ||
    activeTab === 'curriculum' ||
    activeTab === 'knowledge-graph' ||
    activeTab === 'cay-su-kien'
  ) {
    return <TeacherKnowledgeGraphPage onNavigate={onNavigate} currentUser={currentUser} />;
  }
  if (activeTab === 'campaign-editor') {
    return <CampaignEditorPage onNavigate={onNavigate} />;
  }
  if (activeTab === 'advanced') {
    return <ExplorePage role="TEACHER" onNavigate={onNavigate} />;
  }

  // 4. LỚP HỌC (Mục 4/5 - Danh sách lớp, học sinh, giao bài tập)
  if (activeTab === 'classes' || activeTab === 'classrooms' || activeTab === 'lop-hoc') {
    return <TeacherClassesPage onNavigate={onNavigate} />;
  }
  if (activeTab === 'assignments' || activeTab === 'assign' || activeTab === 'assignment') {
    return <SchoolAssignmentsPage onNavigate={onNavigate} />;
  }

  // 5. KẾT QUẢ (Mục 5/5 - Báo cáo mức độ nắm bài, heatmap, hỗ trợ học sinh)
  if (
    activeTab === 'results' ||
    activeTab === 'reports' ||
    activeTab === 'overview' ||
    activeTab === 'heatmap' ||
    activeTab === 'report' ||
    activeTab === 'bao-cao' ||
    activeTab === 'tong-quan' ||
    activeTab === 'ket-qua'
  ) {
    return <SchoolReportsPage onNavigate={onNavigate} />;
  }

  return <TeacherTodayPage onNavigate={onNavigate} />;
}

export default function TeacherApp(props: Partial<RemoteAppProps>) {
  const aliases: Record<string, string> = {
    // 1. Hôm nay
    dashboard: 'today',
    home: 'today',
    'hom-nay': 'today',

    // 2. Bài giảng
    plans: 'lesson-plans',
    'bai-giang': 'lesson-plans',
    'giao-an': 'lesson-plans',

    // 3. Học liệu
    'ai-assistant': 'materials',
    media: 'materials',
    library: 'materials',
    'tu-lieu': 'materials',
    'hoc-lieu': 'materials',
    questions: 'bank',
    'question-bank': 'bank',
    'cau-hoi': 'bank',
    editor: 'dag',
    curriculum: 'dag',
    'knowledge-graph': 'dag',
    'cay-su-kien': 'dag',
    drag: 'dag',

    // 4. Lớp học
    'lop-hoc': 'classes',
    assign: 'assignments',
    assignment: 'assignments',

    // 5. Kết quả
    overview: 'results',
    heatmap: 'results',
    report: 'results',
    reports: 'results',
    'bao-cao': 'results',
    'tong-quan': 'results',
    'ket-qua': 'results',
  };

  const tab = aliases[props.activeTab || ''] || props.activeTab || 'today';

  return (
    <HistoryRouteContext.Provider value={tab}>
      <div className="teacher-ui" data-active-tab={tab}>
        <TeacherRoutes {...props} activeTab={tab} />
      </div>
    </HistoryRouteContext.Provider>
  );
}
