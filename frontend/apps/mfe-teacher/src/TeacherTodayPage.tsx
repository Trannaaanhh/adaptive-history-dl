import {useEffect, useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {tokenStorage} from '@adaptive-history/shared-types';
import {WorkflowFrame, useData, Load} from '../../shell/src/components/WorkflowUI';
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
        setDraftCount(result.total);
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

  return <WorkflowFrame role="TEACHER" title="Hôm nay" onNavigate={onNavigate}>
    <div className="teacher-today">
      <section className="today-overview" aria-labelledby="today-class-heading">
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
            <button type="button" onClick={() => onNavigate?.('lesson-plans')}>Chuẩn bị bài</button>
            <button type="button" disabled={!room || !nextSlot} onClick={() => nextSlot && startLesson(nextSlot)}>Bắt đầu tiết dạy</button>
            <button type="button" disabled={!room} onClick={() => onNavigate?.('classes')}>Mở lớp học</button>
          </div>
        </div>
        <Load {...overview}/>
      </section>

      <div className="today-summary-grid">
        <div className="today-card"><h3>Tiết dạy hôm nay</h3><Load {...schedule}/>{todaySlots.map(s=><section key={s.id}><strong>{s.start_time.slice(0,5)} · {s.title}</strong><p>Phòng {s.room}</p>{s.links.lesson_plan_id?<button onClick={()=>{localStorage.setItem('ah_active_lesson_plan_id',s.links.lesson_plan_id);onNavigate?.('lesson-plans');}}>Mở giáo án</button>:null}{s.links.deck_id?<button onClick={()=>{sessionStorage.setItem('ah_active_slide_deck_id',s.links.deck_id);onNavigate?.('slide-studio');}}>Mở slide</button>:null}{s.links.live_room_id?<button onClick={()=>{sessionStorage.setItem('ah_host_room',s.links.live_room_id);onNavigate?.('live-rooms');}}>Mở phòng</button>:null}</section>)}{schedule.data&&!todaySlots.length?<p>Hôm nay chưa có tiết được duyệt.</p>:null}<button onClick={()=>onNavigate?.('timetable')}>Xem lịch dạy</button></div>
        <div className="today-card">
          <div className="today-card__head"><h3>Giáo án nháp</h3><span className="today-card__badge">{loadingDrafts || draftError ? '—' : draftCount} bản nháp</span></div>
          <Load loading={loadingDrafts} error={draftError} refresh={() => setDraftVersion(value => value + 1)}/>
          {!loadingDrafts && !draftError && <div className="today-table-wrap" role="region" aria-label="Giáo án nháp" tabIndex={0}>
            <table className="today-data-table"><thead><tr><th scope="col">Giáo án</th><th scope="col">Cập nhật</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{draftPlans.map(plan => <tr key={plan.id}>
                <td><strong>{plan.title}</strong><small>{plan.duration_minutes} phút · v{plan.revision}</small></td>
                <td><time dateTime={plan.updated_at}>{new Date(plan.updated_at).toLocaleDateString('vi-VN')}</time></td>
                <td><button type="button" onClick={() => {localStorage.setItem('ah_active_lesson_plan_id', plan.id); onNavigate?.('lesson-plans');}}>Soạn tiếp</button></td>
              </tr>)}{!draftPlans.length && <tr><td colSpan={3}>Chưa có giáo án nháp.</td></tr>}</tbody>
            </table>
          </div>}
          <div className="today-card__footer"><button type="button" onClick={() => onNavigate?.('lesson-plans')}>Tất cả giáo án</button></div>
        </div>

        <div className="today-card">
          <div className="today-card__head"><h3>Bài đã giao</h3><span className="today-card__badge">{assignments.loading || assignments.error ? '—' : recentAssignments.length} bài</span></div>
          <Load {...assignments}/>
          {!assignments.loading && !assignments.error && <div className="today-table-wrap" role="region" aria-label="Bài đã giao" tabIndex={0}>
            <table className="today-data-table"><thead><tr><th scope="col">Bài tập</th><th scope="col">Ngày giao</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{recentAssignments.slice(0, 3).map(item => <tr key={item.id}>
                <td><strong>{item.title}</strong></td>
                <td><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString('vi-VN')}</time></td>
                <td><button type="button" onClick={() => onNavigate?.('assignments')}>Mở bài tập</button></td>
              </tr>)}{!recentAssignments.length && <tr><td colSpan={3}>Chưa có bài đã giao.</td></tr>}</tbody>
            </table>
          </div>}
          <div className="today-card__footer"><button type="button" onClick={() => onNavigate?.('assignments')}>Tất cả bài tập</button></div>
        </div>
      </div>

      <nav className="today-quick-nav" aria-label="Truy cập nhanh">
        {quickLinks.map(([label, tab]) => <button type="button" key={tab} onClick={() => onNavigate?.(tab)}>{label}</button>)}
      </nav>
    </div>
  </WorkflowFrame>;
}
