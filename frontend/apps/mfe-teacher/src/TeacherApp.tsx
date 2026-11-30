import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import React,{lazy,Suspense} from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';

import { TeacherClassesPage, ExplorePage } from '../../shell/src/components/SchoolWorkspace';
import { HistoryRouteContext } from '../../shell/src/components/HistoryChrome';

import './css/TeacherControls.css';

const HomeroomNotices=lazy(()=>import('./HomeroomNotices'));
const ParentLinkReviews=lazy(()=>import('./ParentLinkReviews'));
const AssistantPage=lazy(()=>import('../../mfe-portal/src/AssistantPage'));
const ProfilePage=lazy(()=>import('../../mfe-portal/src/LiveProfilePage'));
const LiveRoomsPage=lazy(()=>import('./LiveRoomsPage'));
const TeacherTodayPage=lazy(()=>import('./TeacherTodayPage'));
const LibraryTeaching=lazy(()=>import('./LibraryTeaching'));
const VisualAssetManager=lazy(()=>import('../../mfe-portal/src/VisualAssetManager'));
const DocumentStudioPage=lazy(()=>import('./DocumentStudioPage'));
const QuestionBankPage=lazy(()=>import('./LiveQuestionBankPage'));
const SchoolAssignmentsPage=lazy(()=>import('./SchoolAssignmentsPage'));
const SchoolReportsPage=lazy(()=>import('./SchoolReportsPage'));
const TeacherKnowledgeGraphPage=lazy(()=>import('./TeacherKnowledgeGraphPage'));
const HomeroomWorkspace=lazy(()=>import('./StaffWorkspaces').then(module=>({default:module.HomeroomWorkspace})));
const SharedDraftSubmissions=lazy(()=>import('./StaffWorkspaces').then(module=>({default:module.SharedDraftSubmissions})));

function TeacherRoutes({
  role = 'TEACHER',
  activeTab = 'today',
  onNavigate,
  currentUser,
  onLogout,
  workspace,
}: Partial<RemoteAppProps>) {
  const policy=useData<{available_roles:{code:string;features:Record<string,boolean>;feature_policy?:Record<string,boolean>}[]}>('/api/v1/auth/my-roles');
  React.useEffect(()=>{const refresh=()=>policy.refresh();addEventListener('ah-permissions-changed',refresh);addEventListener('focus',refresh);return()=>{removeEventListener('ah-permissions-changed',refresh);removeEventListener('focus',refresh);};},[]);
  const scope=workspace||(role==='TEACHER'?'SUBJECT_TEACHER':role);
  const activeRole=policy.data?.available_roles.find(r=>r.code===scope);
  const rights=activeRole?.features;
  if(activeTab==='homeroom-notices'&&scope==='SUBJECT_TEACHER'&&activeRole?.feature_policy?.notices===true&&rights?.notices!==true){
    return <WorkflowFrame role="TEACHER" title="Thông báo gia đình" onNavigate={onNavigate}><p role="status">Chức năng đã bật cho Giáo viên bộ môn. Quản trị viên cần cấp phạm vi lớp cho tài khoản này tại Nhân sự và quyền → Phân quyền chức năng → Phạm vi sử dụng của từng tài khoản.</p></WorkflowFrame>;
  }
  const feature=activeTab==='profile'?null:({
    'parent-link-reviews':'parent_link_review','homeroom-notices':'notices',
    'homeroom-students':'homeroom',
    'live-rooms':'live_classes',materials:'documents','library-design':'documents','visual-assets':'documents',bank:'questions',dag:'curriculum',
    assignments:'assignments_manage','manage-assignments':'assignments_manage',
    results:'reports',classes:'reports',classrooms:'reports','shared-drafts':'shared_drafts',
    'assistant-chat':'assistant','voice-assistant':'assistant',
  } as Record<string,string>)[activeTab]||(scope==='HOMEROOM_TEACHER'?'homeroom':null);
  if(feature&&rights?.[feature]!==true)return <WorkflowFrame role={role} title="Quyền truy cập chức năng" onNavigate={onNavigate}><Load {...policy}/>{!policy.loading&&!policy.error&&<p role="alert">Chức năng này chưa được cấp cho vai trò đang chọn. Liên hệ quản trị viên để kiểm tra quyền và phạm vi sử dụng.</p>}</WorkflowFrame>;
  if(activeTab==='parent-link-reviews')return <ParentLinkReviews workspace={workspace} onNavigate={onNavigate}/>;
  if(activeTab==='homeroom-notices')return <HomeroomNotices workspace={workspace||scope} onNavigate={onNavigate}/>;
  if(activeTab==='results')return <SchoolReportsPage onNavigate={onNavigate}/>;
  if(activeTab==='homeroom-students')return <HomeroomWorkspace activeTab={activeTab} onNavigate={onNavigate} features={rights}/>;
  // Only the start page uses the workspace-specific dashboard.
  if (['dashboard','today','home','hom-nay'].includes(activeTab)&&workspace === 'HOMEROOM_TEACHER') {
    return <HomeroomWorkspace activeTab={activeTab} onNavigate={onNavigate} features={rights} />;
  }

  // Hồ sơ & Trợ lý cá nhân
  if(activeTab==='live-rooms')return <LiveRoomsPage onNavigate={onNavigate}/>;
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

  if(activeTab==='library-design'||(activeTab==='materials'&&new URLSearchParams(window.location.search).has('attemptId')))return <WorkflowFrame role={role} title="Thiết kế học liệu" onNavigate={onNavigate}><LibraryTeaching initialOpen embedded/></WorkflowFrame>;
  if(activeTab==='visual-assets')return <WorkflowFrame role={role} title="Kho ảnh tư liệu" onNavigate={onNavigate}><VisualAssetManager embedded/></WorkflowFrame>;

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
  if (activeTab === 'advanced') {
    return <ExplorePage role="TEACHER" onNavigate={onNavigate} />;
  }

  // 4. LỚP HỌC (Mục 4/5 - Danh sách lớp, học sinh, giao bài tập)
  if (activeTab === 'classes' || activeTab === 'classrooms' || activeTab === 'lop-hoc') {
    return <TeacherClassesPage onNavigate={onNavigate} />;
  }
  if (activeTab === 'manage-assignments' || activeTab === 'assignments' || activeTab === 'assign' || activeTab === 'assignment') {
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

    // Retired tools resolve to the remaining preparation workflow.
    'lesson-plans': 'materials',
    'slide-studio': 'materials',
    plans: 'materials',
    'bai-giang': 'materials',
    'giao-an': 'materials',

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

  const staff=props.workspace==='HOMEROOM_TEACHER';
  const tab=props.activeTab==='campaign-editor'?'materials':props.activeTab==='timetable'?(staff?'dashboard':'today'):staff?(props.activeTab||'dashboard'):(aliases[props.activeTab||'']||props.activeTab||'today');

  return (
    <HistoryRouteContext.Provider value={tab}>
      <div className="teacher-ui" data-active-tab={tab}>
        <Suspense fallback={<WorkflowFrame role={props.workspace==='HOMEROOM_TEACHER'?props.workspace:props.role||'TEACHER'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><TeacherRoutes {...props} activeTab={tab} /></Suspense>
      </div>
    </HistoryRouteContext.Provider>
  );
}
