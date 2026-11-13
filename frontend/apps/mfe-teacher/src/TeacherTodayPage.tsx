import {useEffect, useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {tokenStorage} from '@adaptive-history/shared-types';
import {WorkflowFrame, useData, Load, GettingStarted, TaskOverview, WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import {useSchoolClasses, bookLabel} from '../../shell/src/components/SchoolContext';
import {lessonPlansApi, type LessonPlanSummary} from './api/lessonPlansApi';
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

export default function TeacherTodayPage({onNavigate}: Pick<RemoteAppProps, 'onNavigate'>) {
  const school = useSchoolClasses();
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const schedule=useData<{items:any[]}>(`/api/v1/teacher/timetable/slots?start=${today}&end=${today}`);
  const assignments = useData<AssignmentItem[]>('/api/v1/teacher/assignments');
  const overview = useData<OverviewData>(
    '/api/v1/teacher/overview' + (school.activeClassId ? `?class_id=${school.activeClassId}` : '')
  );
  const [draftPlans, setDraftPlans] = useState<LessonPlanSummary[]>([]);
  const [draftCount, setDraftCount] = useState(0);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [draftError, setDraftError] = useState('');
  const [draftVersion, setDraftVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingDrafts(true);
    setDraftError('');
    lessonPlansApi.list({classroom_id: school.activeClassId || undefined, limit: 3})
      .then(result => {
        if (!active) return;
        setDraftPlans(result.items.filter(plan => plan.status === 'DRAFT'));
        setDraftCount(result.items.filter(plan => plan.status === 'DRAFT').length);
      })
      .catch(() => {if (active) setDraftError('Chưa tải được giáo án.');})
      .finally(() => {if (active) setLoadingDrafts(false);});
    return () => {active = false;};
  }, [school.activeClassId, draftVersion]);

  const room = school.activeClass;
  const className = room?.name.replace(/^lớp\s+/i, '') || '';
  const todaySlots = schedule.data?.items.filter(slot => slot.teacher_id === tokenStorage.getUser()?.id && (!room || slot.classroom_id === room.id)) || [];
  const currentTime = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date());
  const nextSlot = todaySlots.find(slot => slot.end_time.slice(0, 5) > currentTime);
  function startLesson(slot: any) {
    if (slot.links.live_room_id) {
      sessionStorage.setItem('ah_host_room', slot.links.live_room_id);
      onNavigate?.('live-rooms');
    } else if (slot.links.deck_id) {
      sessionStorage.setItem('ah_active_slide_deck_id', slot.links.deck_id);
      onNavigate?.('slide-studio');
    } else if (slot.links.lesson_plan_id) {
      localStorage.setItem('ah_active_lesson_plan_id', slot.links.lesson_plan_id);
      onNavigate?.('lesson-plans');
    } else {
      onNavigate?.('live-rooms');
    }
  }
  const recentAssignments = (assignments.data || []).filter(item => !room || item.classroom_id === room.id);
  const quickLinks = [
    ['Giáo án', 'lesson-plans'], ['Học liệu', 'materials'], ['Lớp học', 'classes'],
    ['Kết quả', 'results'], ['Trợ lý', 'assistant-chat'],
  ];

  return <WorkflowFrame role="TEACHER" title="Việc cần làm" onNavigate={onNavigate}>
    <div className="teacher-today">
      <TaskOverview priority={<><Load {...schedule}/>{nextSlot?<><h3>{nextSlot.title}</h3><p>Tiết sắp dạy · {nextSlot.start_time.slice(0,5)} · {room?.name}</p><WorkspaceAction tab={nextSlot.links.live_room_id?'live-rooms':nextSlot.links.deck_id?'slide-studio':nextSlot.links.lesson_plan_id?'lesson-plans':'live-rooms'} onNavigate={onNavigate} onClick={()=>startLesson(nextSlot)}>Mở tiết dạy</WorkspaceAction></>:<><h3>Chuẩn bị nội dung cho lớp</h3><p>Chọn giáo án hoặc nguồn tài liệu. Rà soát và gửi duyệt trước khi giao câu hỏi cho học sinh.</p><WorkspaceAction tab="materials" onNavigate={onNavigate}>Chuẩn bị tài liệu và câu hỏi</WorkspaceAction></>}</>}
      ongoing={<><h3>Tiếp tục bản soạn</h3><Load loading={loadingDrafts} error={draftError} refresh={()=>setDraftVersion(v=>v+1)}/>{!loadingDrafts&&!draftError&&(draftPlans[0]?<><p>{draftPlans[0].title}</p><WorkspaceAction tab="lesson-plans" onNavigate={onNavigate} onClick={()=>{localStorage.setItem('ah_active_lesson_plan_id',draftPlans[0].id);onNavigate?.('lesson-plans');}}>Soạn tiếp giáo án</WorkspaceAction></>:<p>Chưa có bản nháp trong danh sách giáo án vừa tải.</p>)}</>}/>
      <GettingStarted onNavigate={onNavigate} steps={[{label:'Kiểm tra lớp được phân công',done:school.loading||school.error?null:school.classes.length>0,tab:'classes'},{label:'Chuẩn bị nguồn và nội dung',done:loadingDrafts||draftError?null:draftPlans.length>0,tab:'materials'},{label:'Rà soát rồi giao bài',done:assignments.loading||assignments.error?null:recentAssignments.length>0,tab:'assignments'}]}/>

      <details className="workspace-details"><summary>Thông tin lớp, lịch dạy và bài đã giao</summary><section className="today-overview" aria-labelledby="today-class-heading">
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
            <WorkspaceAction tab="lesson-plans" onNavigate={onNavigate}>Chuẩn bị bài</WorkspaceAction>
            <WorkspaceAction tab={nextSlot?.links.live_room_id?'live-rooms':nextSlot?.links.deck_id?'slide-studio':'lesson-plans'} disabled={!room||!nextSlot} onClick={()=>nextSlot&&startLesson(nextSlot)}>Bắt đầu tiết dạy</WorkspaceAction>
            <WorkspaceAction tab="classes" disabled={!room} onNavigate={onNavigate}>Mở lớp học</WorkspaceAction>
          </div>
        </div>
        <Load {...overview}/>
      </section>

      <div className="today-summary-grid">
        <div className="today-card"><h3>Tiết dạy hôm nay</h3><Load {...schedule}/>{todaySlots.map(s=><section key={s.id}><strong>{s.start_time.slice(0,5)} · {s.title}</strong><p>Phòng {s.room}</p>{s.links.lesson_plan_id?<WorkspaceAction tab="lesson-plans" onClick={()=>{localStorage.setItem('ah_active_lesson_plan_id',s.links.lesson_plan_id);onNavigate?.('lesson-plans');}}>Mở giáo án</WorkspaceAction>:null}{s.links.deck_id?<WorkspaceAction tab="slide-studio" onClick={()=>{sessionStorage.setItem('ah_active_slide_deck_id',s.links.deck_id);onNavigate?.('slide-studio');}}>Mở slide</WorkspaceAction>:null}{s.links.live_room_id?<WorkspaceAction tab="live-rooms" onClick={()=>{sessionStorage.setItem('ah_host_room',s.links.live_room_id);onNavigate?.('live-rooms');}}>Mở phòng</WorkspaceAction>:null}</section>)}{schedule.data&&!todaySlots.length?<p>Hôm nay chưa có tiết được duyệt.</p>:null}<WorkspaceAction tab="timetable" onNavigate={onNavigate}>Xem lịch dạy</WorkspaceAction></div>
        <div className="today-card">
          <div className="today-card__head"><h3>Giáo án nháp</h3><span className="today-card__badge">{loadingDrafts || draftError ? '—' : draftCount} bản nháp trong danh sách vừa tải</span></div>
          <Load loading={loadingDrafts} error={draftError} refresh={() => setDraftVersion(value => value + 1)}/>
          {!loadingDrafts && !draftError && <div className="today-table-wrap" role="region" aria-label="Giáo án nháp" tabIndex={0}>
            <table className="today-data-table"><thead><tr><th scope="col">Giáo án</th><th scope="col">Cập nhật</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{draftPlans.map(plan => <tr key={plan.id}>
                <td><strong>{plan.title}</strong><small>{plan.duration_minutes} phút · v{plan.revision}</small></td>
                <td><time dateTime={plan.updated_at}>{new Date(plan.updated_at).toLocaleDateString('vi-VN')}</time></td>
                <td><WorkspaceAction tab="lesson-plans" onClick={() => {localStorage.setItem('ah_active_lesson_plan_id', plan.id); onNavigate?.('lesson-plans');}}>Soạn tiếp</WorkspaceAction></td>
              </tr>)}{!draftPlans.length && <tr><td colSpan={3}>Chưa có giáo án nháp.</td></tr>}</tbody>
            </table>
          </div>}
          <div className="today-card__footer"><WorkspaceAction tab="lesson-plans" onNavigate={onNavigate}>Tất cả giáo án</WorkspaceAction></div>
        </div>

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
      <section className="workspace-other"><h3>Các việc khác</h3><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Xem bài đã giao và bài nộp</WorkspaceAction><WorkspaceAction tab="results" onNavigate={onNavigate}>Xem học sinh cần hỗ trợ</WorkspaceAction><WorkspaceAction tab="lesson-plans" onNavigate={onNavigate}>Soạn giáo án</WorkspaceAction></section>
    </div>
  </WorkflowFrame>;
}
