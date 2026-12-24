import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import { contentGraphApi, type GraphDto, type PeriodDto, type RelationDto, type TopicDto } from '../../mfe-portal/src/contentGraphApi';
import type { PeriodForm, TopicForm, RelationForm } from './TeacherKnowledgeGraphPage';
import TeacherPageFrame from './components/TeacherPageFrame';
import useUnsavedLessonPlan from './useUnsavedLessonPlan';

type Props = Partial<RemoteAppProps> & {
  periods: PeriodDto[]; topics: TopicDto[]; periodTopics: TopicDto[]; relations: RelationDto[]; graph: GraphDto;
  periodId: string; topicId: string; relationId: string;
  periodForm: PeriodForm; topicForm: TopicForm; relationForm: RelationForm;
  setPeriodForm: Dispatch<SetStateAction<PeriodForm>>; setTopicForm: Dispatch<SetStateAction<TopicForm>>; setRelationForm: Dispatch<SetStateAction<RelationForm>>;
  selectPeriod: (id: string) => void; selectTopic: (id: string) => Promise<void>; selectRelation: (id: string) => void;
  savePeriod: (event: FormEvent<HTMLFormElement>) => Promise<boolean>; saveTopic: (event: FormEvent<HTMLFormElement>) => Promise<boolean>; saveRelation: (event: FormEvent<HTMLFormElement>) => void;
  newPeriod: () => void; busy: boolean; loading: boolean; loadingTopic: boolean; error: string; notice: string;
  setError: (message: string) => void; setNotice: (message: string) => void;
  run: (action: () => Promise<unknown>, success: string) => Promise<boolean>;
};
function Panel({ title, children, id, hidden=false }: { title: string; children: ReactNode; id?: string; hidden?:boolean }) {
  return <section className="event-panel" id={id} hidden={hidden}><h3>{title}</h3><div className="event-panel-body">{children}</div></section>;
}
function Field({ title, children }: { title: string; children: ReactNode }) {
  return <label className="event-field"><span>{title}</span>{children}</label>;
}
function Dialog({ title, children, onClose, showClose=true }: { title: string; children: ReactNode; onClose: () => void; showClose?:boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="event-dialog" onCancel={onClose} aria-label={title}>
    <div className="event-dialog-content"><h3>{title}</h3>{children}{showClose&&<div className="event-dialog-actions"><button type="button" className="event-button" onClick={onClose}>Đóng</button></div>}</div>
  </dialog>;
}
type Draft = { savedAt: string; topicId: string; topicForm: TopicForm; source: string };
const quickLinks = [['Tổng quan & báo cáo', 'report'], ['Ngân hàng câu hỏi', 'questions'], ['Trợ lý sư phạm', 'assistant-chat'], ['Lớp học & giao bài', 'assignments'], ['Thư viện tư liệu', 'media']];

export default function TeacherEventEditorView(p: Props) {
  const [query,setQuery]=useState(''),[editorOpen,setEditorOpen]=useState(false);
  const [restore,setRestore]=useState<Draft|null>(null);
  const [periodModal, setPeriodModal] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const source=p.topicForm.source_reference||'';
  const setSource=(value:string)=>p.setTopicForm(old=>({...old,source_reference:value}));
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'period' | 'topic'; id: string; name: string } | null>(null);
  useUnsavedLessonPlan(dirty);
  const editor = useRef<HTMLFormElement>(null);
  const draftKey = `teacher-event-drafts:${p.currentUser?.id ?? 'local'}`;
  const [drafts, setDrafts] = useState<Draft[]>(() => { try { return JSON.parse(localStorage.getItem(draftKey) || '[]'); } catch { return []; } });
  const period = p.periods.find(item => item.id === p.periodId);
  useEffect(() => { if(restore)return; if (p.periodId) { void p.selectTopic(p.periodTopics[0]?.id ?? ''); } }, [p.periodId]);
  useEffect(() => { if(!restore){setDirty(false);} }, [p.topicId]);
  useEffect(()=>{if(!restore||restore.topicForm.period_id!==p.periodId)return;let active=true;void p.selectTopic(restore.topicId).then(()=>{if(active){p.setTopicForm({...restore.topicForm,source_reference:restore.topicForm.source_reference||restore.source});setDirty(true);setEditorOpen(true);setRestore(null);}});return()=>{active=false;};},[restore,p.periodId]);
  function canLeave(){return !dirty||window.confirm('Nội dung chưa lưu. Bạn có muốn bỏ thay đổi để chọn mục khác?');}
  async function chooseTopic(id:string,edit=false){if(id!==p.topicId&&!canLeave())return;if(id!==p.topicId||!dirty)await p.selectTopic(id);if(edit){setEditorOpen(true);requestAnimationFrame(()=>editor.current?.scrollIntoView({block:'start',behavior:'smooth'}));}}
  function choosePeriod(id:string){if(!canLeave())return;setDirty(false);setEditorOpen(false);setQuery('');p.selectPeriod(id);}
  const matchingTopics=p.periodTopics.filter(topic=>(topic.title+' '+topic.code).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const saveDraft = () => {
    const next = [{ savedAt: new Date().toISOString(), topicId: p.topicId, topicForm: p.topicForm, source }, ...drafts].slice(0, 5);
    try { localStorage.setItem(draftKey, JSON.stringify(next)); setDrafts(next); p.setNotice('Đã lưu bản nháp trên thiết bị này.'); }
    catch { p.setError('Không đủ dung lượng để lưu bản nháp trên thiết bị.'); }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const ok = await p.run(() => target.kind === 'period' ? contentGraphApi.deletePeriod(target.id)
      : contentGraphApi.deleteTopic(target.id), 'Đã xóa mục được chọn.');
    if (ok) { if (target.kind === 'topic') void p.selectTopic(''); setDeleteTarget(null); }
  };

  return <TeacherPageFrame activeTab="drag" className="event-studio" onNavigate={p.onNavigate}>
    <main className="teacher-sheet">
      <p className="event-breadcrumb">Giáo viên / Quản lý chủ đề</p>
      <header><h2>Quản lý chủ đề</h2><p>Chọn thời kỳ để xem, thêm hoặc chỉnh sửa chủ đề.</p></header>
      {p.error && <p className="event-notice event-notice--error" role="alert">{p.error}</p>}
      {p.notice && <p className="event-notice event-notice--success" role="status">{p.notice}</p>}
      <div className="event-columns">
        <div className="event-main">
          <Panel title="Chọn thời kỳ và chủ đề">
            <div className="event-grid"><Field title="Thời kỳ đang chọn"><select value={p.periodId} onChange={event => choosePeriod(event.target.value)} disabled={p.loading}>
              {!period && <option value="">{p.loading ? 'Đang tải...' : 'Chọn thời kỳ'}</option>}{p.periods.map(item => <option key={item.id} value={item.id}>{item.start_year}–{item.end_year}</option>)}
            </select></Field><Field title="Tên thời kỳ"><input value={period?.name ?? ''} readOnly /></Field></div>
            <div className="event-actions"><button className="event-button" onClick={() => { if(!canLeave())return;setDirty(false);p.newPeriod(); setPeriodModal(true); }} aria-label="Thêm thời kỳ" title="Thêm thời kỳ"><Plus size={17} aria-hidden="true" style={{verticalAlign:"middle",marginInlineEnd:6}} />Thêm thời kỳ</button><button className="event-button" disabled={!period} onClick={() => setPeriodModal(true)} aria-label="Sửa thời kỳ" title="Sửa thời kỳ"><Pencil size={17} aria-hidden="true" style={{display:"block",margin:"auto"}} /></button><button className="event-button" disabled={!period || p.busy} onClick={() => setDeleteTarget({ kind: 'period', id: p.periodId, name: period?.name ?? '' })} aria-label="Xóa thời kỳ" title="Xóa thời kỳ"><Trash2 size={17} aria-hidden="true" style={{display:"block",margin:"auto"}} /></button></div>
            <div className="event-chips">{p.periods.map(item => <button key={item.id} className={`event-chip${item.id === p.periodId ? ' is-selected' : ''}`} onClick={() => choosePeriod(item.id)}><span>{item.start_year}–{item.end_year}</span><span className="event-count" aria-label={p.topics.filter(topic => topic.period_id === item.id).length+' chủ đề'}>{p.loading?'…':p.topics.filter(topic => topic.period_id === item.id).length}</span></button>)}</div>
            <div className="event-actions"><button className="event-button event-button--solid" disabled={!period} onClick={() => { void chooseTopic('',true); }} aria-label="Thêm chủ đề" title="Thêm chủ đề"><Plus size={17} aria-hidden="true" style={{verticalAlign:"middle",marginInlineEnd:6}} />Thêm chủ đề</button></div>
            <div><Field title="Tìm chủ đề trong thời kỳ"><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nhập tên hoặc mã chủ đề"/></Field><div className="event-table-wrap event-topic-table"><table className="event-table"><thead><tr><th>Chủ đề</th><th>Niên đại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
              {matchingTopics.map(topic => <tr key={topic.id} className={topic.id === p.topicId ? 'is-selected' : ''}><td><button onClick={() => void chooseTopic(topic.id,true)}>{topic.title}</button></td><td>{topic.event_date || 'Chưa cập nhật'}</td><td>{topic.id === p.topicId && dirty ? 'Đang chỉnh sửa' : 'Đã lưu'}</td><td><button onClick={() => { void chooseTopic(topic.id,true); }} aria-label={'Sửa: ' + topic.title} title='Sửa chủ đề'><Pencil size={17} aria-hidden="true" style={{display:"block",margin:"auto"}} /></button><button onClick={() => setDeleteTarget({ kind: 'topic', id: topic.id, name: topic.title })} aria-label={'Xóa: ' + topic.title} title='Xóa chủ đề'><Trash2 size={17} aria-hidden="true" style={{display:"block",margin:"auto"}} /></button></td></tr>)}
              {!matchingTopics.length && <tr><td colSpan={4}>{p.loading ? 'Đang tải chủ đề…' : query?'Không có chủ đề khớp từ khóa.':'Chưa có chủ đề trong thời kỳ này.'}</td></tr>}</tbody></table></div></div>
            <p className="event-note">Xóa thời kỳ hoặc chủ đề có liên kết cần xác nhận và xử lý các quan hệ phụ thuộc.</p>
          </Panel>
          <Panel title={p.topicId?'Sửa chủ đề':'Thêm chủ đề'} id="event-lesson" hidden={!editorOpen}>
            <form ref={editor} onSubmit={async event => { if (await p.saveTopic(event)) setDirty(false); }} onChange={() => setDirty(true)} className="event-form">
              <fieldset disabled={p.loadingTopic || p.busy} className="event-form-fields">
                <div className="event-grid"><Field title="Tên chủ đề"><input required maxLength={200} value={p.topicForm.title} onChange={event => p.setTopicForm({ ...p.topicForm, title: event.target.value })} /></Field><Field title="Niên đại"><input maxLength={50} value={p.topicForm.event_date || ''} onChange={event => p.setTopicForm({ ...p.topicForm, event_date: event.target.value })} /></Field></div>
                <div className="event-grid"><Field title="Mã chủ đề"><input required maxLength={50} value={p.topicForm.code} onChange={event => p.setTopicForm({ ...p.topicForm, code: event.target.value })} /></Field><Field title="Địa danh"><input maxLength={150} value={p.topicForm.location || ''} onChange={event => p.setTopicForm({ ...p.topicForm, location: event.target.value })} /></Field></div>
                <Field title="Tóm tắt"><textarea required maxLength={10000} rows={2} value={p.topicForm.summary} onChange={event => p.setTopicForm({ ...p.topicForm, summary: event.target.value })} /></Field>
                <Field title="Nội dung bài học"><textarea rows={5} maxLength={100000} value={p.topicForm.content_markdown || ''} onChange={event => p.setTopicForm({ ...p.topicForm, content_markdown: event.target.value })} /></Field>
                <Field title="Nguồn học liệu"><input placeholder="Ghi tên tài liệu, tác giả hoặc URL nguồn" maxLength={2000} value={source} onChange={event => setSource(event.target.value)} /></Field>
                <div className="event-actions"><button type="button" className="event-button" disabled title="Chức năng đính kèm chưa khả dụng">Ảnh / Audio / Video</button><button type="button" className="event-button" onClick={() => p.onNavigate?.('media')}>Mở thư viện tư liệu</button></div>
                <div className="event-table-wrap"><table className="event-table"><thead><tr><th>Tư liệu đa phương tiện</th><th>Nguồn</th><th>Quyền / Duyệt</th><th>Thao tác</th></tr></thead><tbody><tr><td colSpan={4}>Chưa có tư liệu đính kèm.</td></tr></tbody></table></div>
                <div className="event-actions"><button className="event-button event-button--solid" disabled={!p.periodId} type="submit">{p.busy ? 'Đang lưu...' : 'Lưu chủ đề'}</button><button className="event-button" type="button" disabled={!p.topicId} onClick={() => setDeleteTarget({ kind: 'topic', id: p.topicId, name: p.topicForm.title })} aria-label="Xóa chủ đề" title="Xóa chủ đề"><Trash2 size={17} aria-hidden="true" style={{display:"block",margin:"auto"}} /></button></div>
              </fieldset><button type="button" className="event-button" onClick={()=>{if(canLeave()){setDirty(false);setEditorOpen(false);}}}>Đóng trình soạn</button>
            </form>
          </Panel>
        </div>
        <aside className="event-sidebar">
          <details><summary>Tài khoản</summary><Panel title="Tài khoản"><strong>{p.currentUser?.full_name || 'Giáo viên'}</strong><div><span className="event-chip event-chip--red">Giáo viên</span></div><p>{p.currentUser?.email || 'Cổng biên soạn bài học lịch sử'}</p><p className="event-note">{p.currentUser ? 'Phiên làm việc hiện tại' : 'Đăng nhập để lưu thay đổi'}</p><div><button className="event-button" onClick={() => setProfileOpen(true)}>Hồ sơ & bảo mật</button></div></Panel></details>
          <Panel title="Bản nháp"><div><span className="event-chip event-chip--amber">{dirty ? 'Chưa lưu thay đổi' : 'Đang biên soạn'}</span></div><p>Thời kỳ {period ? `${period.start_year}–${period.end_year}` : 'chưa chọn'} · {p.periodTopics.length} chủ đề</p><p>Lần lưu: {drafts[0] ? new Date(drafts[0].savedAt).toLocaleString('vi-VN') : 'Chưa có bản nháp'}</p><div className="event-actions"><button className="event-button event-button--solid" onClick={saveDraft}>Lưu bản nháp</button><button className="event-button" onClick={() => setHistoryOpen(true)}>Bản nháp trên thiết bị</button></div></Panel>
          <details><summary>Công cụ khác</summary><Panel title="Truy cập nhanh"><div className="event-quicklinks">{quickLinks.map(([label, tab]) => <button key={tab} onClick={() => tab === 'dag' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : p.onNavigate?.(tab)}>{label}</button>)}</div></Panel></details>
        </aside>
      </div>
    </main>
    {periodModal && <Dialog title={period ? 'Sửa thời kỳ' : 'Thêm thời kỳ'} onClose={() => setPeriodModal(false)} showClose={false}><form onSubmit={async event => { if (await p.savePeriod(event)) setPeriodModal(false); }}>
      <Field title="Tên thời kỳ"><input required maxLength={150} value={p.periodForm.name} onChange={event => p.setPeriodForm({ ...p.periodForm, name: event.target.value })} /></Field><Field title="Mã đường dẫn"><input required maxLength={150} value={p.periodForm.slug} onChange={event => p.setPeriodForm({ ...p.periodForm, slug: event.target.value })} /></Field>
      <div className="event-grid"><Field title="Năm bắt đầu"><input type="number" required value={p.periodForm.start_year} onChange={event => p.setPeriodForm({ ...p.periodForm, start_year: Number(event.target.value) })} /></Field><Field title="Năm kết thúc"><input type="number" required value={p.periodForm.end_year} onChange={event => p.setPeriodForm({ ...p.periodForm, end_year: Number(event.target.value) })} /></Field></div>
      <Field title="Mô tả"><textarea value={p.periodForm.description || ''} onChange={event => p.setPeriodForm({ ...p.periodForm, description: event.target.value })} /></Field>{p.error && <p role="alert" className="event-notice event-notice--error">{p.error}</p>}<div className="event-dialog-actions">
        <button type="button" className="event-button" onClick={() => setPeriodModal(false)}>Đóng</button>
        <button type="submit" className="event-button event-button--solid" disabled={p.busy}>Lưu thời kỳ</button>
      </div>
    </form></Dialog>}
    {deleteTarget && <Dialog title="Xác nhận xóa" onClose={() => setDeleteTarget(null)}><p>Xóa “{deleteTarget.name}”? {deleteTarget.kind === 'topic' ? 'Các quan hệ nối với bài học này cũng sẽ bị xóa. Nếu còn câu hỏi, học liệu hoặc dữ liệu học tập, hệ thống sẽ chặn xóa và giữ nguyên dữ liệu.' : 'Chỉ xóa được thời kỳ khi không còn bài học bên trong.'}</p>{p.error && <p className="event-notice event-notice--error">{p.error}</p>}<button className="event-button event-button--solid" disabled={p.busy} onClick={() => void confirmDelete()}>Xác nhận xóa</button></Dialog>}
    {profileOpen && <Dialog title="Hồ sơ & bảo mật" onClose={() => setProfileOpen(false)}><p>{p.currentUser?.full_name || 'Bạn chưa đăng nhập.'}</p><p>{p.currentUser?.email}</p><button className="event-button" onClick={()=>p.onNavigate?.('profile')}>Mở hồ sơ và bảo mật</button></Dialog>}
    {historyOpen && <Dialog title="Lịch sử bản nháp trên thiết bị" onClose={() => setHistoryOpen(false)}>{drafts.length ? drafts.map(draft => <button className="event-button" key={draft.savedAt} onClick={async () => { if(!canLeave())return;setRestore(draft);p.selectPeriod(draft.topicForm.period_id);setHistoryOpen(false); }}>{new Date(draft.savedAt).toLocaleString('vi-VN')} · {draft.topicForm.title || 'Chủ đề mới'} · Khôi phục</button>) : <p>Chưa có bản nháp được lưu.</p>}</Dialog>}
  </TeacherPageFrame>;
}
