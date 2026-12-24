import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame, useData, Load, GettingStarted, TaskOverview, WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import {useSchoolClasses, bookLabel} from '../../shell/src/components/SchoolContext';
import './css/TeacherTodayPage.css';

interface AssignmentItem {
  id: string;
  title: string;
  classroom_id: string;
  created_at: string;
}

interface OverviewData {
  heatmap: {id: string; name: string}[];
  support_students: {id: string; name: string}[];
}

interface DocItem {
  id: string;
  title: string;
  status: string;
}

export default function TeacherTodayPage({onNavigate,features}: Pick<RemoteAppProps, 'onNavigate'>&{features?:Record<string,boolean>}) {
  const school = useSchoolClasses();
  const assignments = useData<AssignmentItem[]>(features?.assignments_manage?'/api/v1/teacher/assignments':null);
  const docs = useData<DocItem[]>('/api/v1/teacher/documents');
  const overview = useData<OverviewData>(
    features?.reports?'/api/v1/teacher/overview' + (school.activeClassId ? `?class_id=${school.activeClassId}` : ''):null
  );
  const room = school.activeClass;
  const className = room?.name.replace(/^lớp\s+/i, '') || '';
  const recentAssignments = (assignments.data || []).filter(item => !room || item.classroom_id === room.id);
  const docList = docs.data || [];
  const readyDocs = docList.filter(d => d.status === 'PUBLISHED' || d.status === 'CLASS_PUBLISHED').length;
  const needsActionDocs = docList.filter(d => d.status === 'DRAFT' || d.status === 'REJECTED' || d.status === 'NEEDS_REVISION').length;
  const quickLinks = [
    ['Học liệu', 'materials'], ['Lớp học', 'classes'],
    ['Kết quả', 'results'], ['Trợ lý', 'assistant-chat'],
  ];

  return <WorkflowFrame role="TEACHER" title="Việc cần làm" onNavigate={onNavigate}>
    <div className="teacher-today">
      <TaskOverview priority={<><h3>Chuẩn bị nội dung cho lớp</h3><Load {...docs}/>{!docs.loading && !docs.error && (needsActionDocs > 0 ? <p>Hiện có <strong>{readyDocs}</strong> học liệu sẵn sàng và <strong>{needsActionDocs}</strong> tài liệu cần rà soát hoặc chỉnh sửa trước khi dùng cho lớp.</p> : readyDocs > 0 ? <p>Hiện có <strong>{readyDocs}</strong> học liệu đã sẵn sàng. Bạn có thể soạn thêm câu hỏi hoặc giao bài cho lớp.</p> : <p>Chọn nguồn tài liệu. Rà soát và gửi duyệt trước khi giao câu hỏi cho học sinh.</p>)}<WorkspaceAction tab="materials" onNavigate={onNavigate}>Chuẩn bị tài liệu và câu hỏi</WorkspaceAction></>}
      ongoing={<><h3>Theo dõi bài đã giao</h3><Load {...assignments}/>{assignments.data&&(recentAssignments[0]?<><p>{recentAssignments[0].title}</p><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Xem bài đã giao và bài nộp</WorkspaceAction></>:<><p>Chưa có bài tập được giao cho lớp đang xem.</p><WorkspaceAction tab="assignments" disabled={room?.teaching_access===false} onNavigate={onNavigate}>Giao bài cho lớp</WorkspaceAction></>)}</>}/>
      <div className="workflow-row">
        <WorkspaceAction tab="homeroom-students" onNavigate={onNavigate}>Học sinh và gia đình</WorkspaceAction>
        <WorkspaceAction tab="parent-link-reviews" onNavigate={onNavigate}>Liên kết chờ xác minh</WorkspaceAction>
        <WorkspaceAction tab="homeroom-notices" onNavigate={onNavigate}>Gửi thông báo gia đình</WorkspaceAction>
      </div>
      <GettingStarted onNavigate={onNavigate} steps={[{label:'Kiểm tra lớp được phân công',done:school.loading||school.error?null:school.classes.length>0,tab:'classes'},{label:'Chuẩn bị nguồn và nội dung',done:docs.loading||docs.error?null:docList.length>0,tab:'materials'},{label:'Rà soát rồi giao bài',done:assignments.loading||assignments.error?null:recentAssignments.length>0,tab:'assignments'}]}/>

      <details className="workspace-details"><summary>Thông tin lớp và bài đã giao</summary><section className="today-overview" aria-labelledby="today-class-heading">
        <h3 id="today-class-heading">{room ? `Lớp ${className}` : 'Lớp phụ trách'}</h3>
        <div className="today-overview-content">
          {room ? <div className="today-table-wrap" role="region" aria-label="Thông tin lớp" tabIndex={0}>
            <table className="today-class-table"><tbody>
              <tr><th scope="row">Năm học</th><td>{room.school_year}</td><th scope="row">Khối</th><td>{room.grade}</td></tr>
              <tr><th scope="row">Bộ sách</th><td>{room.textbook ? bookLabel(room.textbook) : 'Chưa cấu hình'}</td><th scope="row">Sĩ số</th><td>{overview.loading ? 'Đang tải…' : overview.data ? `${overview.data.heatmap.length} học sinh` : '—'}</td></tr>
              <tr><th scope="row">Mã lớp</th><td>{room.code}</td><th scope="row">Cần hỗ trợ</th><td>{overview.data ? `${overview.data.support_students.length} học sinh` : '—'}</td></tr>
            </tbody></table>
          </div> : <p>{school.classes.length ? 'Chọn lớp ở thanh trên.' : 'Chưa có lớp được phân công.'}</p>}
          <div className="today-hero-actions">
            <WorkspaceAction tab="materials" onNavigate={onNavigate}>Chuẩn bị bài</WorkspaceAction>

            <WorkspaceAction tab="classes" disabled={!room} onNavigate={onNavigate}>Mở lớp học</WorkspaceAction>
          </div>
        </div>
        <Load {...overview}/>
      </section>

      <div className="today-summary-grid">
        <div className="today-card">
          <div className="today-card__head"><h3>Bài đã giao</h3><span className="today-card__badge">{assignments.loading || assignments.error ? '—' : recentAssignments.length} bài</span></div>
          <Load {...assignments}/>
          {!assignments.loading && !assignments.error && <div className="today-table-wrap" role="region" aria-label="Bài đã giao" tabIndex={0}>
            <table className="today-data-table"><thead><tr><th scope="col">Bài tập</th><th scope="col">Ngày giao</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{recentAssignments.slice(0, 3).map(item => <tr key={item.id}>
                <td><strong>{item.title}</strong></td>
                <td><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString('vi-VN')}</time></td>
                <td><WorkspaceAction tab="assignments" onClick={() => {const url=new URL(location.href);url.searchParams.set('assignmentId',item.id);url.searchParams.set('classroomId',item.classroom_id);history.replaceState(history.state,'',url);onNavigate?.('assignments');}}>Xem bài đã giao</WorkspaceAction></td>
              </tr>)}{!recentAssignments.length && <tr><td colSpan={3}>Chưa có bài đã giao.</td></tr>}</tbody>
            </table>
          </div>}
          <div className="today-card__footer"><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Tất cả bài tập</WorkspaceAction></div>
        </div>
      </div>

      <nav className="today-quick-nav" aria-label="Truy cập nhanh">
        {quickLinks.map(([label, tab]) => <WorkspaceAction key={tab} tab={tab} onNavigate={onNavigate}>{label}</WorkspaceAction>)}
      </nav></details>
      <section className="workspace-other"><h3>Các việc khác</h3><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Xem bài đã giao và bài nộp</WorkspaceAction><WorkspaceAction tab="results" onNavigate={onNavigate}>Xem học sinh cần hỗ trợ</WorkspaceAction></section>
    </div>
  </WorkflowFrame>;
}
