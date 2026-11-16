import { useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import { contentGraphApi, contentGraphRequest, type GraphDto, type PeriodDto, type RelationDto, type TopicDto } from '../../mfe-portal/src/contentGraphApi';
import type { PeriodForm, TopicForm, RelationForm } from './TeacherKnowledgeGraphPage';
import TeacherPageFrame from './components/TeacherPageFrame';
import useUnsavedLessonPlan from './useUnsavedLessonPlan';
import EventGraphCanvas from './components/EventGraphCanvas';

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
function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="event-dialog" onCancel={onClose} aria-label={title}>
    <div className="event-dialog-content"><h3>{title}</h3>{children}<div><button className="event-button" onClick={onClose}>Đóng</button></div></div>
  </dialog>;
}
type Draft = { savedAt: string; topicId: string; topicForm: TopicForm; source: string };
const quickLinks = [['Tổng quan & báo cáo', 'report'], ['Cây sự kiện', 'drag'], ['Ngân hàng câu hỏi', 'questions'], ['Trợ lý sư phạm', 'ai-assistant'], ['Lớp học & giao bài', 'assignments'], ['Thư viện tư liệu', 'media']];

export default function TeacherEventEditorView(p: Props) {
  const [view,setView]=useState(()=>new URLSearchParams(location.search).get('editorView')==='graph'?'graph':'list');
  const [query,setQuery]=useState(''),[editorOpen,setEditorOpen]=useState(false);
  const [restore,setRestore]=useState<Draft|null>(null);
  const [periodModal, setPeriodModal] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [source, setSource] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'period' | 'topic' | 'relation'; id: string; name: string } | null>(null);
  useUnsavedLessonPlan(dirty);
  const editor = useRef<HTMLFormElement>(null);
  const draftKey = `teacher-event-drafts:${p.currentUser?.id ?? 'local'}`;
  const [drafts, setDrafts] = useState<Draft[]>(() => { try { return JSON.parse(localStorage.getItem(draftKey) || '[]'); } catch { return []; } });
  const period = p.periods.find(item => item.id === p.periodId);
  const selected = p.topics.find(item => item.id === p.topicId);
  useEffect(() => { if(restore)return; if (p.periodId) { void p.selectTopic(p.periodTopics[0]?.id ?? ''); p.selectRelation(''); } }, [p.periodId]);
  useEffect(() => { if(!restore){setDirty(false); setSource('');} }, [p.topicId]);
  useEffect(()=>{if(!restore||restore.topicForm.period_id!==p.periodId)return;let active=true;void p.selectTopic(restore.topicId).then(()=>{if(active){p.setTopicForm(restore.topicForm);setSource(restore.source);setDirty(true);setEditorOpen(true);setRestore(null);}});return()=>{active=false;};},[restore,p.periodId]);
  function canLeave(){return !dirty||window.confirm('Nội dung chưa lưu. Bạn có muốn bỏ thay đổi để chọn mục khác?');}
  function changeView(next:string){setView(next);const url=new URL(location.href);url.searchParams.set('editorView',next);history.replaceState(null,'',url);}
  async function chooseTopic(id:string,edit=false){if(id!==p.topicId&&!canLeave())return;if(id!==p.topicId||!dirty)await p.selectTopic(id);if(edit){setEditorOpen(true);requestAnimationFrame(()=>editor.current?.scrollIntoView({block:'start',behavior:'smooth'}));}}
  function choosePeriod(id:string){if(!canLeave())return;setDirty(false);setEditorOpen(false);setQuery('');p.selectPeriod(id);}
  const matchingTopics=p.periodTopics.filter(topic=>(topic.title+' '+topic.code).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const periodGraph = useMemo(() => {
    const nodes = (p.graph?.nodes || []).filter(node => node.period_id === p.periodId);
    const ids = new Set(nodes.map(node => node.id));
    return { nodes, edges: (p.graph?.edges || []).filter(edge => ids.has(edge.source) && ids.has(edge.target)) };
  }, [p.graph, p.periodId]);
  const checkDag = () => {
    const edges = (p.graph?.edges || []).filter(edge => edge.id !== p.relationId).map(({ source, target }) => ({ source, target }));
    if (p.relationForm.source_topic_id && p.relationForm.target_topic_id) edges.push({ source: p.relationForm.source_topic_id, target: p.relationForm.target_topic_id });
    const active = new Set<string>(), visited = new Set<string>();
    const visit = (id: string): boolean => {
      if (active.has(id)) return true;
      if (visited.has(id)) return false;
      active.add(id);
      if (edges.filter(edge => edge.source === id).some(edge => visit(edge.target))) return true;
      active.delete(id); visited.add(id); return false;
    };
    const cycle = edges.some(edge => visit(edge.source));
    p.setError(cycle ? 'Phát hiện chu trình trong quan hệ đang chọn. Cạnh chưa được lưu. Hãy đổi bài nguồn hoặc bài đích.' : '');
    p.setNotice(cycle ? '' : 'Kiểm tra DAG: đồ thị không có chu trình.');
    return !cycle;
  };
  const saveDraft = () => {
    const next = [{ savedAt: new Date().toISOString(), topicId: p.topicId, topicForm: p.topicForm, source }, ...drafts].slice(0, 5);
    try { localStorage.setItem(draftKey, JSON.stringify(next)); setDrafts(next); p.setNotice('Đã lưu bản nháp trên thiết bị này.'); }
    catch { p.setError('Không đủ dung lượng để lưu bản nháp trên thiết bị.'); }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const ok = await p.run(() => target.kind === 'period' ? contentGraphApi.deletePeriod(target.id)
      : target.kind === 'topic' ? contentGraphApi.deleteTopic(target.id) : contentGraphApi.deleteRelation(target.id), 'Đã xóa mục được chọn.');
    if (ok) { if (target.kind === 'topic') void p.selectTopic(''); if (target.kind === 'relation') p.selectRelation(''); setDeleteTarget(null); }
  };
  const topicOptions = p.topics.map(item => <option key={item.id} value={item.id}>{item.title}</option>);

  return <TeacherPageFrame activeTab="drag" className="event-studio" onNavigate={p.onNavigate}>
    <main className="teacher-sheet">
      <p className="event-breadcrumb">Giáo viên / Quản lý chủ đề</p>
      <header><h2>Quản lý chủ đề và quan hệ bài học</h2><p>Biên soạn chủ đề và xác định nội dung học trước, học sau. Timeline dùng để xem sự kiện theo thời gian.</p></header><nav className="event-view-tabs" aria-label="Chế độ quản lý chủ đề"><button className="event-button" aria-pressed={view==='list'} onClick={()=>changeView('list')}>Danh sách chủ đề <span className="event-count" aria-label={p.loading?'Đang tải':p.topics.length+' chủ đề'}>{p.loading?'…':p.topics.length}</span></button><button className="event-button" aria-pressed={view==='graph'} onClick={()=>changeView('graph')}>Sơ đồ quan hệ <span className="event-count" aria-label={p.loading?'Đang tải':p.relations.length+' quan hệ'}>{p.loading?'…':p.relations.length}</span></button></nav>
      {p.error && <p className="event-notice event-notice--error" role="alert">{p.error}</p>}
      {p.notice && <p className="event-notice event-notice--success" role="status">{p.notice}</p>}
      <div className="event-columns">
        <div className="event-main">
          <Panel title="Chọn thời kỳ và chủ đề">
            <div className="event-grid"><Field title="Thời kỳ đang chọn"><select value={p.periodId} onChange={event => choosePeriod(event.target.value)} disabled={p.loading}>
              {!period && <option value="">{p.loading ? 'Đang tải...' : 'Chọn thời kỳ'}</option>}{p.periods.map(item => <option key={item.id} value={item.id}>{item.start_year}–{item.end_year}</option>)}
            </select></Field><Field title="Tên thời kỳ"><input value={period?.name ?? ''} readOnly /></Field></div>
            <div className="event-actions"><button className="event-button" onClick={() => { if(!canLeave())return;setDirty(false);p.newPeriod(); setPeriodModal(true); }}>Thêm thời kỳ</button><button className="event-button" disabled={!period} onClick={() => setPeriodModal(true)}>Sửa thời kỳ</button><button className="event-button" disabled={!period || p.busy} onClick={() => setDeleteTarget({ kind: 'period', id: p.periodId, name: period?.name ?? '' })}>Xóa thời kỳ</button><button className="event-button event-button--solid" disabled={!period} onClick={() => { void chooseTopic('',true); }}>Thêm chủ đề</button></div>
            <div className="event-chips">{p.periods.map(item => <button key={item.id} className={`event-chip${item.id === p.periodId ? ' is-selected' : ''}`} onClick={() => choosePeriod(item.id)}><span>{item.start_year}–{item.end_year}</span><span className="event-count" aria-label={p.topics.filter(topic => topic.period_id === item.id).length+' chủ đề'}>{p.loading?'…':p.topics.filter(topic => topic.period_id === item.id).length}</span></button>)}</div>
            <div hidden={view!=='list'}><Field title="Tìm chủ đề trong thời kỳ"><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nhập tên hoặc mã chủ đề"/></Field><div className="event-table-wrap event-topic-table"><table className="event-table"><thead><tr><th>Chủ đề</th><th>Niên đại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
              {matchingTopics.map(topic => <tr key={topic.id} className={topic.id === p.topicId ? 'is-selected' : ''}><td><button onClick={() => void chooseTopic(topic.id,true)}>{topic.title}</button></td><td>{topic.event_date || 'Chưa cập nhật'}</td><td>{topic.id === p.topicId && dirty ? 'Đang chỉnh sửa' : 'Đã lưu'}</td><td><button onClick={() => { void chooseTopic(topic.id,true); }}>Sửa</button><button onClick={() => setDeleteTarget({ kind: 'topic', id: topic.id, name: topic.title })}>Xóa</button><button onClick={()=>{void chooseTopic(topic.id);changeView('graph');}}>Xem trên sơ đồ</button></td></tr>)}
              {!matchingTopics.length && <tr><td colSpan={4}>{p.loading ? 'Đang tải chủ đề…' : query?'Không có chủ đề khớp từ khóa.':'Chưa có chủ đề trong thời kỳ này.'}</td></tr>}</tbody></table></div></div>
            <p className="event-note">Xóa thời kỳ hoặc chủ đề có liên kết cần xác nhận và xử lý các quan hệ phụ thuộc.</p>
          </Panel>
          <Panel title="Sơ đồ quan hệ" id="event-map" hidden={view!=='graph'}>
            {view==='graph'&&(p.loading ? <p role="status">Đang tải sơ đồ…</p> : <EventGraphCanvas key={p.periodId} graph={periodGraph} topics={p.periodTopics} selectedId={p.topicId} selectedEdgeId={p.relationId}
              onSelect={id => void chooseTopic(id)} onSelectEdge={p.selectRelation}
              onConnect={({ source, target }) => { if (source && target) { p.selectRelation(''); p.setRelationForm(form => ({ ...form, source_topic_id: source, target_topic_id: target })); p.setNotice('Đã chọn bài nguồn và bài đích. Kiểm tra rồi lưu quan hệ bên dưới.'); } }}
              onMove={(id, position) => { void contentGraphRequest(`/topics/${id}/position`, { method: 'PATCH', body: JSON.stringify({ coordinate_x: position.x, coordinate_y: position.y }) }).then(() => { if (id === p.topicId) p.setTopicForm(form => ({ ...form, coordinate_x: position.x, coordinate_y: position.y })); }).catch(reason => p.setError(reason instanceof Error ? reason.message : 'Không lưu được vị trí.')); }}>
              {p.periods.map(item => <button key={item.id} type="button" className={`event-button${item.id === p.periodId ? ' event-button--solid' : ''}`} onClick={() => choosePeriod(item.id)}>{item.start_year}–{item.end_year}</button>)}
            </EventGraphCanvas>)}
            <p className="event-note">Nút đang chọn: <strong>{selected?.title || 'Chưa chọn'}</strong>. Kéo điểm nối từ chủ đề nguồn đến chủ đề đích; chọn đường nối để sửa hoặc xóa.</p>
          </Panel>
          <Panel title={p.topicId?'Sửa chủ đề':'Thêm chủ đề'} id="event-lesson" hidden={!editorOpen}>
            <form ref={editor} onSubmit={async event => { if (await p.saveTopic(event)) setDirty(false); }} onChange={() => setDirty(true)} className="event-form">
              <fieldset disabled={p.loadingTopic || p.busy} className="event-form-fields">
                <div className="event-grid"><Field title="Tên chủ đề"><input required maxLength={200} value={p.topicForm.title} onChange={event => p.setTopicForm({ ...p.topicForm, title: event.target.value })} /></Field><Field title="Niên đại"><input maxLength={50} value={p.topicForm.event_date || ''} onChange={event => p.setTopicForm({ ...p.topicForm, event_date: event.target.value })} /></Field></div>
                <div className="event-grid"><Field title="Mã chủ đề"><input required maxLength={50} value={p.topicForm.code} onChange={event => p.setTopicForm({ ...p.topicForm, code: event.target.value })} /></Field><Field title="Địa danh"><input maxLength={150} value={p.topicForm.location || ''} onChange={event => p.setTopicForm({ ...p.topicForm, location: event.target.value })} /></Field></div>
                <Field title="Tóm tắt"><textarea required rows={2} value={p.topicForm.summary} onChange={event => p.setTopicForm({ ...p.topicForm, summary: event.target.value })} /></Field>
                <Field title="Nội dung bài học"><textarea rows={5} value={p.topicForm.content_markdown || ''} onChange={event => p.setTopicForm({ ...p.topicForm, content_markdown: event.target.value })} /></Field>
                <Field title="Nguồn học liệu"><input placeholder="Ghi nguồn tham khảo cho bản nháp" value={source} onChange={event => setSource(event.target.value)} /></Field>
                <div className="event-actions"><button type="button" className="event-button" disabled title="Chức năng đính kèm chưa khả dụng">Ảnh / Audio / Video</button><button type="button" className="event-button" onClick={() => p.onNavigate?.('media')}>Mở thư viện tư liệu</button></div>
                <div className="event-table-wrap"><table className="event-table"><thead><tr><th>Media</th><th>Nguồn</th><th>Quyền / Duyệt</th><th>Thao tác</th></tr></thead><tbody><tr><td colSpan={4}>Chưa có tư liệu đính kèm.</td></tr></tbody></table></div>
                <div className="event-actions"><button className="event-button event-button--solid" disabled={!p.periodId} type="submit">{p.busy ? 'Đang lưu...' : 'Lưu chủ đề'}</button><button className="event-button" type="button" disabled={!p.topicId} onClick={() => setDeleteTarget({ kind: 'topic', id: p.topicId, name: p.topicForm.title })}>Xóa chủ đề</button></div>
              </fieldset><button type="button" className="event-button" onClick={()=>{if(canLeave()){setDirty(false);setEditorOpen(false);}}}>Đóng trình soạn</button>
            </form>
          </Panel>
          <Panel title="Thiết lập quan hệ" id="event-relations" hidden={view!=='graph'}>
            <form onSubmit={event => { event.preventDefault(); if (checkDag()) p.saveRelation(event); }} className="event-form">
              <div className="event-grid"><Field title="Chủ đề nguồn"><select required value={p.relationForm.source_topic_id} onChange={event => p.setRelationForm({ ...p.relationForm, source_topic_id: event.target.value })}><option value="">Chọn chủ đề nguồn</option>{topicOptions}</select></Field><Field title="Chủ đề đích"><select required value={p.relationForm.target_topic_id} onChange={event => p.setRelationForm({ ...p.relationForm, target_topic_id: event.target.value })}><option value="">Chọn chủ đề đích</option>{topicOptions}</select></Field></div>
              <div className="event-grid"><Field title="Loại quan hệ"><select value={p.relationForm.relation_type} onChange={event => p.setRelationForm({ ...p.relationForm, relation_type: event.target.value as RelationForm['relation_type'] })}><option value="PREREQUISITE">Cần học trước</option><option value="CAUSAL">Nguyên nhân – kết quả</option><option value="CHRONOLOGICAL">Trước – sau theo thời gian</option></select></Field><Field title="Mức nắm bài cần đạt (%)"><input type="number" min={0} max={100} value={Math.round(p.relationForm.min_mastery_required * 100)} onChange={event => p.setRelationForm({ ...p.relationForm, min_mastery_required: Number(event.target.value) / 100 })} /><small>Áp dụng cho quan hệ tiên quyết.</small></Field></div>
              <Field title="Quan hệ đang chọn"><select value={p.relationId} onChange={event => p.selectRelation(event.target.value)}><option value="">Tạo quan hệ mới</option>{p.relations.map(item => <option key={item.id} value={item.id}>{p.topics.find(topic => topic.id === item.source_topic_id)?.title} → {p.topics.find(topic => topic.id === item.target_topic_id)?.title}</option>)}</select></Field>
              <Field title="Mô tả quan hệ"><input value={p.relationForm.description || ''} onChange={event => p.setRelationForm({ ...p.relationForm, description: event.target.value })} /></Field>
              <div className="event-actions"><button className="event-button event-button--solid" disabled={p.busy} type="submit">Thêm / lưu quan hệ</button><button type="button" className="event-button" disabled={!p.relationId || p.busy} onClick={() => setDeleteTarget({ kind: 'relation', id: p.relationId, name: 'quan hệ đang chọn' })}>Xóa quan hệ</button><button type="button" className="event-button" onClick={checkDag}>Kiểm tra vòng lặp</button></div>
            </form>
            <details><summary>Giải thích các loại quan hệ</summary><div className="event-table-wrap"><table className="event-table"><thead><tr><th>Loại</th><th>Ý nghĩa</th><th>Kiểm tra</th></tr></thead><tbody><tr><td>PREREQUISITE</td><td>Đủ kiến thức để mở bài đích</td><td>Ngưỡng mastery · Không chu trình</td></tr><tr><td>CAUSAL</td><td>Quan hệ nguyên nhân – kết quả</td><td>Đối chiếu nguồn và chiều quan hệ</td></tr><tr><td>CHRONOLOGICAL</td><td>Trình tự thời gian</td><td>Đối chiếu niên đại trước / sau</td></tr></tbody></table></div></details>
            <div className="event-actions"><button className="event-button" onClick={() => setPreviewOpen(true)}>Xem trước bản đồ</button><button className="event-button" disabled title="Chức năng xuất bản chưa khả dụng">Xuất bản · Chưa hỗ trợ</button></div>
            <p className="event-note">Bản nháp và nguồn học liệu được lưu trên thiết bị này. Kiểm tra DAG trước khi lưu quan hệ.</p>
          </Panel>
        </div>
        <aside className="event-sidebar">
          <details><summary>Tài khoản</summary><Panel title="Tài khoản"><strong>{p.currentUser?.full_name || 'Giáo viên'}</strong><div><span className="event-chip event-chip--red">Giáo viên</span></div><p>{p.currentUser?.email || 'Cổng biên soạn bài học lịch sử'}</p><p className="event-note">{p.currentUser ? 'Phiên làm việc hiện tại' : 'Đăng nhập để lưu thay đổi'}</p><div><button className="event-button" onClick={() => setProfileOpen(true)}>Hồ sơ & bảo mật</button></div></Panel></details>
          <Panel title="Bản nháp"><div><span className="event-chip event-chip--amber">{dirty ? 'Chưa lưu thay đổi' : 'Đang biên soạn'}</span></div><p>Thời kỳ {period ? `${period.start_year}–${period.end_year}` : 'chưa chọn'} · {periodGraph.nodes.length} nút</p><p>Lần lưu: {drafts[0] ? new Date(drafts[0].savedAt).toLocaleString('vi-VN') : 'Chưa có bản nháp'}</p><p className="event-note">{p.error ? 'Có thông tin cần kiểm tra.' : `${periodGraph.edges.length} quan hệ giữa các bài học.`}</p><div className="event-actions"><button className="event-button event-button--solid" onClick={saveDraft}>Lưu bản nháp</button><button className="event-button" onClick={() => setHistoryOpen(true)}>Bản nháp trên thiết bị</button></div></Panel>
          <details><summary>Công cụ khác</summary><Panel title="Truy cập nhanh"><div className="event-quicklinks">{quickLinks.map(([label, tab]) => <button key={tab} onClick={() => tab === 'dag' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : p.onNavigate?.(tab)}>{label}</button>)}</div></Panel></details>
        </aside>
      </div>
    </main>
    {periodModal && <Dialog title={period ? 'Sửa thời kỳ' : 'Thêm thời kỳ'} onClose={() => setPeriodModal(false)}><form onSubmit={async event => { if (await p.savePeriod(event)) setPeriodModal(false); }}>
      <Field title="Tên thời kỳ"><input required maxLength={150} value={p.periodForm.name} onChange={event => p.setPeriodForm({ ...p.periodForm, name: event.target.value })} /></Field><Field title="Mã đường dẫn"><input required maxLength={150} value={p.periodForm.slug} onChange={event => p.setPeriodForm({ ...p.periodForm, slug: event.target.value })} /></Field>
      <div className="event-grid"><Field title="Năm bắt đầu"><input type="number" required value={p.periodForm.start_year} onChange={event => p.setPeriodForm({ ...p.periodForm, start_year: Number(event.target.value) })} /></Field><Field title="Năm kết thúc"><input type="number" required value={p.periodForm.end_year} onChange={event => p.setPeriodForm({ ...p.periodForm, end_year: Number(event.target.value) })} /></Field></div>
      <Field title="Mô tả"><textarea value={p.periodForm.description || ''} onChange={event => p.setPeriodForm({ ...p.periodForm, description: event.target.value })} /></Field>{p.error && <p role="alert" className="event-notice event-notice--error">{p.error}</p>}<button type="submit" className="event-button event-button--solid" disabled={p.busy}>Lưu thời kỳ</button>
    </form></Dialog>}
    {deleteTarget && <Dialog title="Xác nhận xóa" onClose={() => setDeleteTarget(null)}><p>Xóa “{deleteTarget.name}”? {deleteTarget.kind === 'topic' ? 'Các quan hệ nối với bài học này cũng sẽ bị xóa. Nếu còn câu hỏi, học liệu hoặc dữ liệu học tập, hệ thống sẽ chặn xóa và giữ nguyên dữ liệu.' : deleteTarget.kind === 'period' ? 'Chỉ xóa được thời kỳ khi không còn bài học bên trong.' : 'Chỉ xóa quan hệ được chọn; các bài học vẫn được giữ lại.'}</p>{p.error && <p className="event-notice event-notice--error">{p.error}</p>}<button className="event-button event-button--solid" disabled={p.busy} onClick={() => void confirmDelete()}>Xác nhận xóa</button></Dialog>}
    {profileOpen && <Dialog title="Hồ sơ & bảo mật" onClose={() => setProfileOpen(false)}><p>{p.currentUser?.full_name || 'Bạn chưa đăng nhập.'}</p><p>{p.currentUser?.email}</p><a className="event-button" href="/">Mở trang chủ & đăng nhập</a></Dialog>}
    {historyOpen && <Dialog title="Lịch sử bản nháp trên thiết bị" onClose={() => setHistoryOpen(false)}>{drafts.length ? drafts.map(draft => <button className="event-button" key={draft.savedAt} onClick={async () => { if(!canLeave())return;setRestore(draft);p.selectPeriod(draft.topicForm.period_id);setHistoryOpen(false); }}>{new Date(draft.savedAt).toLocaleString('vi-VN')} · {draft.topicForm.title || 'Chủ đề mới'} · Khôi phục</button>) : <p>Chưa có bản nháp được lưu.</p>}</Dialog>}
    {previewOpen && <Dialog title="Xem trước bản đồ" onClose={() => setPreviewOpen(false)}><EventGraphCanvas key={p.periodId} graph={periodGraph} topics={p.periodTopics} selectedId={p.topicId} selectedEdgeId="" onSelect={() => {}} onSelectEdge={() => {}} onConnect={() => {}} onMove={() => {}} /></Dialog>}
  </TeacherPageFrame>;
}
