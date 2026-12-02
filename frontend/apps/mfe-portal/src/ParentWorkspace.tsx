import {useEffect, useState} from 'react';
import {apiFetch, type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame, useData, Load, useAction, Feedback, TaskOverview, GettingStarted, WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import {statusLabel} from '../../shell/src/components/SchoolContext';
import {fields, percent, type Report} from './FamilyLearningReport';
import './ParentWorkspace.css';

type ParentTab = 'dashboard' | 'parent-links' | 'parent-teachers' | 'parent-progress' | 'parent-assignments' | 'parent-tests' | 'parent-notices';
type ChildLink = {id: string; student_id: string; classroom_id: string; classroom_name: string; full_name: string; status: string; review_note: string | null};
type Notice = {id: string; title: string; body: string; created_at: string};
type Teacher = {id: string; full_name: string; contact_phone: string | null} | null;
type TeacherDirectory = {classroom: {id: string; name: string; school_year: string}; homeroom_teacher: Teacher; history_teacher: Teacher};

const sections: {tab: ParentTab; number: string; title: string; description: string}[] = [
  {tab: 'parent-links', number: '01', title: 'Liên kết con', description: 'Nhập mã từ giáo viên phụ trách lớp và theo dõi yêu cầu xác minh.'},
  {tab: 'parent-teachers', number: '02', title: 'Giáo viên của con', description: 'Xem giáo viên phụ trách lớp, giáo viên Lịch sử và số điện thoại liên hệ.'},
  {tab: 'parent-progress', number: '03', title: 'Tiến độ học tập', description: 'Xem chủ đề đã đánh giá và nội dung con cần hỗ trợ.'},
  {tab: 'parent-assignments', number: '04', title: 'Bài tập của lớp', description: 'Theo dõi bài được giao, trạng thái nộp và điểm bài tập.'},
  {tab: 'parent-tests', number: '05', title: 'Lần kiểm tra', description: 'Xem lịch sử các lần kiểm tra đã hoàn thành.'},
  {tab: 'parent-notices', number: '06', title: 'Thông báo lớp', description: 'Đọc thông báo của lớp trong ứng dụng.'},
];

export default function ParentWorkspace({activeTab = 'dashboard', onNavigate}: Partial<RemoteAppProps>) {
  const [localTab, setLocalTab] = useState<ParentTab>('dashboard');
  const tab: ParentTab = onNavigate
    ? (sections.some(section => section.tab === activeTab) ? activeTab as ParentTab : 'dashboard')
    : (sections.some(section => section.tab === activeTab) ? activeTab as ParentTab : localTab);
  const children = useData<ChildLink[]>('/api/v1/parent/children');
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('studentId') || '');
  const [showInvitation, setShowInvitation] = useState(false);
  const [openNoticeId, setOpenNoticeId] = useState('');
  const action = useAction();

  useEffect(() => {
    const changed = () => setSelectedId(new URLSearchParams(location.search).get('studentId') || '');
    addEventListener('ah-notification-navigation',changed);addEventListener('popstate',changed);
    return()=>{removeEventListener('ah-notification-navigation',changed);removeEventListener('popstate',changed);};
  }, []);

  const links = children.data || [];
  const approved = links.filter(link => link.status === 'APPROVED');
  const pending = links.filter(link => link.status === 'PENDING');
  const child = approved.find(link => link.student_id === selectedId) || approved[0];
  const reportTab = tab === 'parent-progress' || tab === 'parent-assignments' || tab === 'parent-tests';
  const report = useData<Report>(reportTab && child ? `/api/v1/parent/child/${child.student_id}/mastery-report` : null);
  const notices = useData<Notice[]>((tab === 'parent-notices' || tab === 'dashboard') && child ? `/api/v1/parent/child/${child.student_id}/notices` : null);
  const teachers = useData<TeacherDirectory>(tab === 'parent-teachers' && child ? `/api/v1/parent/child/${child.student_id}/teachers` : null);
  const title = tab === 'dashboard' ? 'Đồng hành cùng con' : sections.find(section => section.tab === tab)?.title || 'Đồng hành cùng con';

  function go(next: ParentTab) {
    if (onNavigate) onNavigate(next);
    else setLocalTab(next);
  }

  function chooseChild(id: string) {
    setSelectedId(id);
    setOpenNoticeId('');
    const url = new URL(location.href);
    url.searchParams.set('studentId', id);
    history.replaceState(history.state, '', url);
  }

  return <WorkflowFrame role="PARENT" title={title} onNavigate={onNavigate}>
    <div className="parent-workspace">
      <Feedback {...action} />
      <Load {...children} />

      {tab === 'dashboard' && <>
        {child&&<label>Con đang xem<select value={child.student_id} onChange={e=>chooseChild(e.target.value)}>{approved.map(link=><option key={link.id} value={link.student_id}>{link.full_name} · {link.classroom_name}</option>)}</select></label>}
        <TaskOverview priority={<>{!children.loading&&!children.error&&(child?<><h3>Thông báo của {child.full_name}</h3><Load {...notices}/>{notices.data&&!notices.error&&<p>{notices.data[0]?.title||'Chưa có thông báo cho con đang xem.'}</p>}<WorkspaceAction tab="parent-notices" onNavigate={onNavigate}>Đọc thông báo lớp</WorkspaceAction></>:pending.length?<><h3>Liên kết đang chờ xác minh</h3><p>Nhà trường/người có quyền cần kiểm tra thông tin gia đình trước khi cho xem dữ liệu của con.</p><WorkspaceAction tab="parent-links" onNavigate={onNavigate}>Theo dõi yêu cầu liên kết</WorkspaceAction></>:<><h3>{links.some(l=>l.status==='REVOKED')?'Liên kết đã bị thu hồi':'Liên kết với con để bắt đầu'}</h3><p>{links.some(l=>l.status==='REVOKED')?'Bạn chưa được xem dữ liệu học tập qua liên kết đã thu hồi. Liên hệ giáo viên để xác minh lại.':'Nhập mã do giáo viên phụ trách lớp cung cấp rồi chờ xác minh; không gửi công khai mã liên kết.'}</p><WorkspaceAction tab="parent-links" onNavigate={onNavigate}>Xem và gửi yêu cầu liên kết</WorkspaceAction></>)}</>}
        ongoing={<><h3>Việc học cần đồng hành</h3><p>Điểm bài tập, tiến độ hoạt động đọc và mức độ nắm bài là ba chỉ số khác nhau. Chỉ xem dữ liệu của con đã được xác minh.</p>{child&&<WorkspaceAction tab="parent-assignments" onNavigate={onNavigate}>Xem bài tập của con</WorkspaceAction>}</>}
        other={child?<><WorkspaceAction tab="parent-progress" onNavigate={onNavigate}>Xem kết quả học tập</WorkspaceAction><WorkspaceAction tab="parent-teachers" onNavigate={onNavigate}>Liên hệ giáo viên của con</WorkspaceAction></>:undefined}/>
        <GettingStarted onNavigate={onNavigate} steps={[{label:'Gửi yêu cầu liên kết con',done:children.loading||children.error?null:links.length>0,tab:'parent-links'},{label:'Chờ nhà trường xác minh',done:children.loading||children.error?null:approved.length>0,tab:'parent-links'},{label:'Xem thông báo và việc học',done:null,tab:'parent-notices'}]}/>
      </>}

      {tab === 'parent-links' && <>
        <div className="parent-workspace__section-intro"><p>Nhận mã mời dùng một lần từ giáo viên phụ trách lớp. Sau khi gửi yêu cầu, giáo viên cần xác minh quan hệ trước khi bạn xem báo cáo của học sinh.</p></div>
        <section className="parent-workspace__panel">
          <h3>Gửi yêu cầu liên kết</h3>
          <p>Nếu chưa có mã, hãy xin giáo viên phụ trách lớp gửi riêng. Sau khi gửi, bạn sẽ thấy trạng thái yêu cầu ở mục bên dưới.</p>
          <form className="parent-workspace__form" onSubmit={event => {
            const form = fields(event);
            void action.run(async () => {
              const parts = form.invitation.trim().split('.');
              if (parts.length !== 3) throw Error('Mã mời không đúng định dạng. Hãy sao chép đầy đủ mã từ giáo viên phụ trách lớp.');
              await apiFetch('/api/v1/parent/link-student', {method: 'POST', body: JSON.stringify({student_code: parts[0], classroom_id: parts[1], link_pin: parts[2], relationship: form.relationship})});
              action.setMessage('Đã gửi yêu cầu. Vui lòng chờ giáo viên phụ trách lớp xác minh.');
              children.refresh();
            });
          }}>
            <label>Mã mời từ giáo viên phụ trách lớp
              <span className="parent-workspace__invitation"><input name="invitation" type={showInvitation ? 'text' : 'password'} autoComplete="off" required maxLength={200} placeholder="Dán đầy đủ mã mời được gửi riêng" /><button type="button" onClick={() => setShowInvitation(value => !value)}>{showInvitation ? 'Ẩn mã' : 'Hiện mã'}</button></span>
            </label>
            <label>Quan hệ với học sinh<select name="relationship"><option value="FATHER">Cha</option><option value="MOTHER">Mẹ</option><option value="GUARDIAN">Người giám hộ</option></select></label>
            <button className="parent-workspace__primary" disabled={action.busy}>Gửi yêu cầu liên kết</button>
          </form>
        </section>
        <section className="parent-workspace__panel">
          <div className="parent-workspace__panel-heading"><h3>Trạng thái liên kết</h3><button type="button" onClick={children.refresh} disabled={children.loading}>Kiểm tra lại</button></div>
          <div className="parent-workspace__table-wrap" role="region" aria-label="Trạng thái liên kết con" tabIndex={0}><table><thead><tr><th scope="col">Học sinh</th><th scope="col">Lớp</th><th scope="col">Trạng thái</th><th scope="col">Ghi chú xác minh</th></tr></thead><tbody>
            {links.map(link => <tr key={link.id}><th scope="row">{link.full_name}</th><td>{link.classroom_name}</td><td><span className="parent-workspace__badge">{statusLabel(link.status)}</span></td><td>{link.review_note || (link.status === 'PENDING' ? 'Đang chờ giáo viên xác minh' : '—')}</td></tr>)}
            {!children.loading&&!children.error&&!links.length && <tr><td colSpan={4}>Bạn chưa gửi yêu cầu liên kết nào.</td></tr>}
          </tbody></table></div>
        </section>
      </>}

      {tab !== 'dashboard' && tab !== 'parent-links' && <>
        {child ? <>
          <div className="parent-workspace__student-bar">
            <label>Đang xem thông tin của<select value={child.student_id} onChange={event => chooseChild(event.target.value)}>{approved.map(link => <option key={link.id} value={link.student_id}>{link.full_name} · {link.classroom_name}</option>)}</select></label>
            <button type="button" onClick={() => {children.refresh(); if (reportTab) report.refresh(); else if (tab === 'parent-teachers') teachers.refresh(); else notices.refresh();}} disabled={children.loading || report.loading || notices.loading || teachers.loading}>Cập nhật dữ liệu</button>
          </div>
          {tab === 'parent-teachers' && <section className="parent-workspace__panel">
            <h3>Giáo viên của {child.full_name}</h3>
            <p>Thông tin giáo viên đang được phân công cho lớp của con. Số điện thoại liên hệ do giáo viên cập nhật trong hồ sơ.</p>
            <Load {...teachers} />
            {teachers.data && <div className="parent-workspace__teachers">
              <TeacherCard title="Giáo viên phụ trách lớp" teacher={teachers.data.homeroom_teacher} classroom={teachers.data.classroom} />
              <TeacherCard title="Giáo viên dạy Lịch sử" teacher={teachers.data.history_teacher} classroom={teachers.data.classroom} />
            </div>}
          </section>}
          {reportTab && <Load {...report} />}
          {tab === 'parent-progress' && report.data && <ProgressView report={report.data} />}
          {tab === 'parent-assignments' && report.data && <AssignmentsView report={report.data} />}
          {tab === 'parent-tests' && report.data && <TestsView report={report.data} />}
          {tab === 'parent-notices' && <section className="parent-workspace__panel">
            <h3>Thông báo của lớp</h3>
            <p>Thông báo được gửi trong ứng dụng cho phụ huynh của lớp hoặc riêng học sinh này.</p>
            <Load {...notices} />
            <div className="parent-workspace__table-wrap" role="region" aria-label="Thông báo của lớp" tabIndex={0}><table><thead><tr><th scope="col">Tiêu đề</th><th scope="col">Thời gian</th><th scope="col">Thao tác</th></tr></thead><tbody>
              {notices.data?.map(notice => <tr key={notice.id}><th scope="row">{notice.title}</th><td>{new Date(notice.created_at).toLocaleString('vi-VN')}</td><td><button type="button" aria-expanded={openNoticeId === notice.id} onClick={() => setOpenNoticeId(openNoticeId === notice.id ? '' : notice.id)}>{openNoticeId === notice.id ? 'Thu gọn' : 'Đọc thông báo'}</button></td></tr>)}
              {!notices.loading && !notices.error && !notices.data?.length && <tr><td colSpan={3}>Chưa có thông báo cho học sinh này.</td></tr>}
            </tbody></table></div>
            {notices.data?.filter(notice => notice.id === openNoticeId).map(notice => <article key={notice.id} className="parent-workspace__notice-detail"><h4>{notice.title}</h4><p>{notice.body}</p><small>{new Date(notice.created_at).toLocaleString('vi-VN')}</small></article>)}
          </section>}
        </> : !children.loading&&!children.error && <div className="parent-workspace__empty"><h3>Chưa có học sinh được xác minh</h3><p>Bạn cần gửi mã mời liên kết và chờ giáo viên phụ trách lớp duyệt trước khi xem thông tin học tập.</p><button className="parent-workspace__primary" type="button" onClick={() => go('parent-links')}>Liên kết với con</button></div>}
      </>}
    </div>
  </WorkflowFrame>;
}

function TeacherCard({title, teacher, classroom}: {title: string; teacher: Teacher; classroom: TeacherDirectory['classroom']}) {
  return <article className="parent-workspace__teacher-card">
    <h4>{title}</h4>
    <dl>
      <div><dt>Họ và tên</dt><dd>{teacher?.full_name || 'Chưa phân công'}</dd></div>
      <div><dt>Lớp phụ trách</dt><dd>{classroom.name} · {classroom.school_year}</dd></div>
      <div><dt>Số điện thoại</dt><dd>{teacher?.contact_phone ? <a href={`tel:${teacher.contact_phone}`}>{teacher.contact_phone}</a> : 'Chưa cập nhật'}</dd></div>
    </dl>
  </article>;
}

function ProgressView({report}: {report: Report}) {
  return <>
    <p className="parent-workspace__model-note">Mức độ nắm bài là ước lượng từ mô hình thử nghiệm cho môn Lịch sử. Chủ đề chưa có điểm nghĩa là chưa được đánh giá.</p>
    <section className="parent-workspace__panel"><h3>Nội dung con cần ôn thêm</h3>
      {report.gaps.length ? <div className="parent-workspace__table-wrap" role="region" aria-label="Chủ đề cần hỗ trợ" tabIndex={0}><table><thead><tr><th scope="col">Chủ đề</th><th scope="col">Mức độ nắm bài</th><th scope="col">Gợi ý</th></tr></thead><tbody>{report.gaps.map(topic => <tr key={topic.id}><th scope="row">{topic.title}</th><td>{percent(topic.score)}</td><td>Nhắc con xem lại bài học và trao đổi với giáo viên.</td></tr>)}</tbody></table></div> : <p>Chưa ghi nhận chủ đề có điểm dưới 60%. Khi chưa có điểm, hệ thống chưa đủ cơ sở kết luận.</p>}
    </section>
    <section className="parent-workspace__panel"><h3>Mức độ nắm bài theo chủ đề</h3>
      <div className="parent-workspace__table-wrap" role="region" aria-label="Tiến độ theo chủ đề" tabIndex={0}><table><thead><tr><th scope="col">Chủ đề</th><th scope="col">Mức độ nắm bài</th><th scope="col">Đánh giá gần nhất</th></tr></thead><tbody>{report.topics.map(topic => <tr key={topic.id}><th scope="row">{topic.title}</th><td>{percent(topic.score)}{topic.score !== null && <meter min={0} max={1} value={topic.score} aria-label={`Mức độ nắm bài ${topic.title}`} />}</td><td>{topic.assessed_at ? new Date(topic.assessed_at).toLocaleString('vi-VN') : 'Chưa đánh giá'}</td></tr>)}
        {!report.topics.length && <tr><td colSpan={3}>Chưa có chủ đề trong báo cáo.</td></tr>}</tbody></table></div>
    </section>
  </>;
}

function AssignmentsView({report}: {report: Report}) {
  return <section className="parent-workspace__panel"><h3>Bài tập của lớp</h3><p>Điểm bài tập là kết quả chấm bài, được hiển thị riêng với mức độ nắm bài theo chủ đề.</p>
    <div className="parent-workspace__table-wrap" role="region" aria-label="Bài tập của học sinh" tabIndex={0}><table><thead><tr><th scope="col">Bài tập</th><th scope="col">Trạng thái</th><th scope="col">Điểm</th><th scope="col">Thời gian nộp</th></tr></thead><tbody>{report.assignments.map(assignment => <tr key={assignment.id}><th scope="row">{assignment.title}</th><td><span className="parent-workspace__badge">{statusLabel(assignment.status)}</span></td><td>{assignment.score == null ? 'Chưa có' : assignment.score}</td><td>{assignment.submitted_at ? new Date(assignment.submitted_at).toLocaleString('vi-VN') : '—'}</td></tr>)}
      {!report.assignments.length && <tr><td colSpan={4}>Chưa có bài tập được giao cho học sinh này.</td></tr>}</tbody></table></div>
  </section>;
}

function TestsView({report}: {report: Report}) {
  return <section className="parent-workspace__panel"><h3>Các lần kiểm tra đã hoàn thành</h3>
    <div className="parent-workspace__table-wrap" role="region" aria-label="Lịch sử kiểm tra" tabIndex={0}><table><thead><tr><th scope="col">STT</th><th scope="col">Hoàn thành lúc</th><th scope="col">Số câu hỏi</th></tr></thead><tbody>{report.recent_tests.map((test, index) => <tr key={`${test.completed_at}-${index}`}><td>{index + 1}</td><td>{new Date(test.completed_at).toLocaleString('vi-VN')}</td><td>{test.questions}</td></tr>)}
      {!report.recent_tests.length && <tr><td colSpan={3}>Chưa có lần kiểm tra hoàn thành.</td></tr>}</tbody></table></div>
    <p className="parent-workspace__model-note">Báo cáo hiện chưa có dữ liệu chuyên cần, điểm các môn khác hoặc radar bốn mức nhận thức.</p>
  </section>;
}
