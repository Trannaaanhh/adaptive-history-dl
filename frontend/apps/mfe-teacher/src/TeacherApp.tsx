import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import React,{lazy,Suspense} from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';

import { TeacherClassesPage, ExplorePage } from '../../shell/src/components/SchoolWorkspace';
import { HistoryRouteContext } from '../../shell/src/components/HistoryChrome';

import './css/TeacherControls.css';

const ParentLinkReviews=lazy(()=>import('./ParentLinkReviews'));
const AssistantPage=lazy(()=>import('../../mfe-portal/src/AssistantPage'));
const ProfilePage=lazy(()=>import('../../mfe-portal/src/LiveProfilePage'));
const TimetablePage=lazy(()=>import('./TimetablePage'));
const LiveRoomsPage=lazy(()=>import('./LiveRoomsPage'));
const SlideStudioPage=lazy(()=>import('./SlideStudioPage'));
const TeacherTodayPage=lazy(()=>import('./TeacherTodayPage'));
const TeacherLessonPlansPage=lazy(()=>import('./TeacherLessonPlansPage'));
const DocumentStudioPage=lazy(()=>import('./DocumentStudioPage'));
const QuestionBankPage=lazy(()=>import('./LiveQuestionBankPage'));
const SchoolAssignmentsPage=lazy(()=>import('./SchoolAssignmentsPage'));
const SchoolReportsPage=lazy(()=>import('./SchoolReportsPage'));
const TeacherKnowledgeGraphPage=lazy(()=>import('./TeacherKnowledgeGraphPage'));
const CampaignEditorPage=lazy(()=>import('./CampaignEditorPage'));
const StaffWorkspaces=lazy(()=>import('./StaffWorkspaces'));
const SharedDraftSubmissions=lazy(()=>import('./StaffWorkspaces').then(module=>({default:module.SharedDraftSubmissions})));

function TeacherRoutes({
  role = 'TEACHER',
  activeTab = 'today',
  onNavigate,
  currentUser,
  onLogout,
  workspace,
}: Partial<RemoteAppProps>) {
  const policy=useData<{available_roles:{code:string;features:Record<string,boolean>}[]}>('/api/v1/auth/my-roles');
  React.useEffect(()=>{const refresh=()=>policy.refresh();addEventListener('ah-permissions-changed',refresh);addEventListener('focus',refresh);return()=>{removeEventListener('ah-permissions-changed',refresh);removeEventListener('focus',refresh);};},[]);
  const scope=workspace||'SUBJECT_TEACHER';
  const rights=policy.data?.available_roles.find(r=>r.code===scope)?.features;
  const feature=activeTab==='parent-link-reviews'?'parent_link_review':activeTab==='homeroom-notices'?'notices':activeTab==='profile'?null:
    activeTab==='results'?'reports':activeTab==='timetable'?'timetable':scope==='HOMEROOM_TEACHER'?'homeroom':scope==='HEAD_OF_DEPARTMENT'?'peer_review':
    ({'lesson-plans':'lesson_plans','slide-studio':'slides','live-rooms':'live_classes',materials:'documents',bank:'questions',dag:'curriculum',
      'campaign-editor':'documents',assignments:'assignments',results:'reports','shared-drafts':'shared_drafts','assistant-chat':'assistant','voice-assistant':'assistant'} as Record<string,string>)[activeTab];
  if(feature&&(!rights||rights[feature]===false))return <WorkflowFrame role={scope==='HOMEROOM_TEACHER'||scope==='HEAD_OF_DEPARTMENT'?scope:'TEACHER'} title="Quyền truy cập chức năng" onNavigate={onNavigate}><Load {...policy}/>{!policy.loading&&!policy.error&&<p role="alert">Chức năng này chưa được cấp cho không gian đang chọn. Liên hệ quản trị viên để kiểm tra quyền và phân công.</p>}</WorkflowFrame>;
  if(activeTab==='parent-link-reviews')return <ParentLinkReviews workspace={workspace} onNavigate={onNavigate}/>;
  if(activeTab==='results')return <SchoolReportsPage onNavigate={onNavigate}/>;
  // Không gian chuyên biệt (Chủ nhiệm / Tổ trưởng)
  if (workspace === 'HOMEROOM_TEACHER' || workspace === 'HEAD_OF_DEPARTMENT') {
    return <StaffWorkspaces workspace={workspace} activeTab={activeTab} onNavigate={onNavigate} features={rights} />;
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

  const staff=props.workspace==='HOMEROOM_TEACHER'||props.workspace==='HEAD_OF_DEPARTMENT';
  const tab=staff?(props.activeTab||'dashboard'):(aliases[props.activeTab||'']||props.activeTab||'today');

  return (
    <HistoryRouteContext.Provider value={tab}>
      <div className="teacher-ui" data-active-tab={tab}>
        <Suspense fallback={<WorkflowFrame role={props.workspace==='HOMEROOM_TEACHER'||props.workspace==='HEAD_OF_DEPARTMENT'?props.workspace:props.role||'TEACHER'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><TeacherRoutes {...props} activeTab={tab} /></Suspense>
      </div>
    </HistoryRouteContext.Provider>
  );
}
