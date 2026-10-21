import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { contentGraphApi, type GraphDto, type PeriodDto, type RelationDto, type TopicDto } from '../../mfe-portal/src/contentGraphApi';

type PeriodForm = Omit<PeriodDto, 'id'>;
type TopicForm = Omit<TopicDto, 'id' | 'created_by'>;
type RelationForm = Omit<RelationDto, 'id'>;

const emptyPeriod: PeriodForm = { name: '', slug: '', start_year: 1945, end_year: 1954, description: '', order_index: 0 };
const emptyTopic: TopicForm = { period_id: '', code: '', title: '', summary: '', content_markdown: '', event_date: '', location: '', coordinate_x: 0, coordinate_y: 0 };
const emptyRelation: RelationForm = { source_topic_id: '', target_topic_id: '', relation_type: 'PREREQUISITE', min_mastery_required: 0.6, description: '' };
const fieldStyle = { width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #344158', background: '#0b1220', color: '#e5e7eb' } as const;
const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 } as const;

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Không thực hiện được yêu cầu.';
}

export default function TeacherKnowledgeGraphPage() {
  const [periods, setPeriods] = useState<PeriodDto[]>([]);
  const [topics, setTopics] = useState<TopicDto[]>([]);
  const [relations, setRelations] = useState<RelationDto[]>([]);
  const [graph, setGraph] = useState<GraphDto>({ nodes: [], edges: [] });
  const [periodId, setPeriodId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [relationId, setRelationId] = useState('');
  const [periodForm, setPeriodForm] = useState<PeriodForm>(emptyPeriod);
  const [topicForm, setTopicForm] = useState<TopicForm>(emptyTopic);
  const [relationForm, setRelationForm] = useState<RelationForm>(emptyRelation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = async () => {
    const [nextPeriods, nextTopics, nextRelations, nextGraph] = await Promise.all([
      contentGraphApi.periods(), contentGraphApi.topics(), contentGraphApi.relations(), contentGraphApi.graph(),
    ]);
    setPeriods(nextPeriods);
    setTopics(nextTopics);
    setRelations(nextRelations);
    setGraph(nextGraph);
    const activePeriod = nextPeriods.find((period: PeriodDto) => period.id === periodId) || nextPeriods[0];
    setPeriodId(activePeriod?.id || '');
    if (activePeriod) setPeriodForm({ name: activePeriod.name, slug: activePeriod.slug, start_year: activePeriod.start_year, end_year: activePeriod.end_year, description: activePeriod.description || '', order_index: activePeriod.order_index });
  };

  useEffect(() => {
    let active = true;
    Promise.all([contentGraphApi.periods(), contentGraphApi.topics(), contentGraphApi.relations(), contentGraphApi.graph()])
      .then(([nextPeriods, nextTopics, nextRelations, nextGraph]) => {
        if (!active) return;
        setPeriods(nextPeriods);
        setTopics(nextTopics);
        setRelations(nextRelations);
        setGraph(nextGraph);
        const firstPeriod = nextPeriods[0];
        setPeriodId(firstPeriod?.id || '');
        if (firstPeriod) setPeriodForm({ name: firstPeriod.name, slug: firstPeriod.slug, start_year: firstPeriod.start_year, end_year: firstPeriod.end_year, description: firstPeriod.description || '', order_index: firstPeriod.order_index });
      })
      .catch(reason => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, []);

  const periodTopics = useMemo(() => topics.filter(topic => topic.period_id === periodId), [topics, periodId]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      await reload();
      setNotice(success);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const savePeriod = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const action = periodId && periods.some(period => period.id === periodId)
      ? contentGraphApi.updatePeriod(periodId, periodForm)
      : contentGraphApi.createPeriod(periodForm);
    void run(() => action, 'Đã lưu thời kỳ.');
  };

  const saveTopic = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const action = topicId
      ? contentGraphApi.updateTopic(topicId, topicForm)
      : contentGraphApi.createTopic(topicForm);
    void run(() => action, 'Đã lưu chủ đề và nội dung bài học.');
  };

  const saveRelation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const action = relationId
      ? contentGraphApi.updateRelation(relationId, relationForm)
      : contentGraphApi.createRelation(relationForm);
    void run(() => action, 'Đã lưu quan hệ đồ thị.');
  };

  const selectPeriod = (id: string) => {
    setPeriodId(id);
    const period = periods.find(item => item.id === id);
    if (period) setPeriodForm({ name: period.name, slug: period.slug, start_year: period.start_year, end_year: period.end_year, description: period.description || '', order_index: period.order_index });
  };

  const selectTopic = async (id: string) => {
    setTopicId(id);
    if (!id) {
      setTopicForm({ ...emptyTopic, period_id: periodId });
      return;
    }
    try {
      const topic = await contentGraphApi.topic(id);
      setTopicForm({
        period_id: topic.period_id, code: topic.code, title: topic.title, summary: topic.summary,
        content_markdown: topic.content_markdown || '', event_date: topic.event_date || '', location: topic.location || '',
        coordinate_x: topic.coordinate_x, coordinate_y: topic.coordinate_y,
      });
      setError('');
    } catch (reason) {
      setError(errorText(reason));
    }
  };

  const selectRelation = (id: string) => {
    setRelationId(id);
    const relation = relations.find(item => item.id === id);
    setRelationForm(relation ? {
      source_topic_id: relation.source_topic_id, target_topic_id: relation.target_topic_id,
      relation_type: relation.relation_type, min_mastery_required: relation.min_mastery_required,
      description: relation.description || '',
    } : emptyRelation);
  };

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
    <header className="glass-card">
      <h2 style={{ margin: '0 0 8px' }}>Quản lý Cây Sự kiện (DAG)</h2>
      <p style={{ color: 'var(--text-muted)', margin: 0 }}>Dữ liệu thời kỳ, chủ đề, nội dung bài học và quan hệ được tải từ Core API.</p>
      <div style={{ display: 'flex', gap: 18, marginTop: 14, color: '#94a3b8', flexWrap: 'wrap' }}>
        <span>{periods.length} thời kỳ</span><span>{graph.nodes.length} chủ đề</span><span>{graph.edges.length} cạnh</span>
      </div>
    </header>

    {error && <div role="alert" className="glass-card" style={{ border: '1px solid #ef4444', color: '#fecaca' }}>{error}</div>}
    {notice && <div role="status" className="glass-card" style={{ border: '1px solid #10b981', color: '#a7f3d0' }}>{notice}</div>}

    <section className="glass-card">
      <h3 style={{ marginTop: 0 }}>Thời kỳ</h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {periods.map(period => <button key={period.id} type="button" onClick={() => selectPeriod(period.id)} aria-pressed={period.id === periodId}>{period.start_year}–{period.end_year}</button>)}
        <button type="button" onClick={() => { setPeriodId(''); setPeriodForm(emptyPeriod); }}>Thêm thời kỳ</button>
        {periodId && <button type="button" onClick={() => void run(() => contentGraphApi.deletePeriod(periodId), 'Đã xóa thời kỳ.')}>Xóa thời kỳ đang chọn</button>}
      </div>
      <form onSubmit={savePeriod} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={gridStyle}>
          <input aria-label="Tên thời kỳ" placeholder="Tên thời kỳ" value={periodForm.name} onChange={event => setPeriodForm({ ...periodForm, name: event.target.value })} style={fieldStyle} required maxLength={150} />
          <input aria-label="Slug" placeholder="slug" value={periodForm.slug} onChange={event => setPeriodForm({ ...periodForm, slug: event.target.value })} style={fieldStyle} required maxLength={150} />
          <input aria-label="Năm bắt đầu" type="number" value={periodForm.start_year} onChange={event => setPeriodForm({ ...periodForm, start_year: Number(event.target.value) })} style={fieldStyle} required />
          <input aria-label="Năm kết thúc" type="number" value={periodForm.end_year} onChange={event => setPeriodForm({ ...periodForm, end_year: Number(event.target.value) })} style={fieldStyle} required />
        </div>
        <textarea aria-label="Mô tả thời kỳ" placeholder="Mô tả" value={periodForm.description || ''} onChange={event => setPeriodForm({ ...periodForm, description: event.target.value })} style={fieldStyle} rows={2} />
        <button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thời kỳ'}</button>
      </form>
    </section>

    <section className="glass-card">
      <h3 style={{ marginTop: 0 }}>Chủ đề và bài học</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <select aria-label="Chọn chủ đề để sửa" value={topicId} onChange={event => void selectTopic(event.target.value)} style={{ ...fieldStyle, maxWidth: 460 }}>
          <option value="">Tạo chủ đề mới</option>
          {periodTopics.map(topic => <option key={topic.id} value={topic.id}>{topic.code} · {topic.title}</option>)}
        </select>
        {topicId && <button type="button" onClick={() => void run(() => contentGraphApi.deleteTopic(topicId), 'Đã xóa chủ đề.')}>Xóa chủ đề</button>}
      </div>
      <form onSubmit={saveTopic} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={gridStyle}>
          <select aria-label="Thời kỳ của chủ đề" value={topicForm.period_id || periodId} onChange={event => setTopicForm({ ...topicForm, period_id: event.target.value })} style={fieldStyle} required>
            {periods.map(period => <option key={period.id} value={period.id}>{period.name}</option>)}
          </select>
          <input aria-label="Mã chủ đề" placeholder="Mã chủ đề" value={topicForm.code} onChange={event => setTopicForm({ ...topicForm, code: event.target.value })} style={fieldStyle} required maxLength={50} />
          <input aria-label="Tên chủ đề" placeholder="Tên chủ đề" value={topicForm.title} onChange={event => setTopicForm({ ...topicForm, title: event.target.value })} style={fieldStyle} required maxLength={200} />
          <input aria-label="Mốc thời gian" placeholder="Mốc thời gian" value={topicForm.event_date || ''} onChange={event => setTopicForm({ ...topicForm, event_date: event.target.value })} style={fieldStyle} maxLength={50} />
          <input aria-label="Địa điểm" placeholder="Địa điểm" value={topicForm.location || ''} onChange={event => setTopicForm({ ...topicForm, location: event.target.value })} style={fieldStyle} maxLength={150} />
          <input aria-label="Tọa độ X" type="number" placeholder="Tọa độ X" value={topicForm.coordinate_x} onChange={event => setTopicForm({ ...topicForm, coordinate_x: Number(event.target.value) })} style={fieldStyle} />
          <input aria-label="Tọa độ Y" type="number" placeholder="Tọa độ Y" value={topicForm.coordinate_y} onChange={event => setTopicForm({ ...topicForm, coordinate_y: Number(event.target.value) })} style={fieldStyle} />
        </div>
        <textarea aria-label="Tóm tắt" placeholder="Tóm tắt" value={topicForm.summary} onChange={event => setTopicForm({ ...topicForm, summary: event.target.value })} style={fieldStyle} rows={3} required />
        <textarea aria-label="Nội dung bài học Markdown" placeholder="Nội dung bài học Markdown" value={topicForm.content_markdown || ''} onChange={event => setTopicForm({ ...topicForm, content_markdown: event.target.value })} style={fieldStyle} rows={10} />
        <button type="submit" disabled={busy || periods.length === 0}>{busy ? 'Đang lưu…' : 'Lưu chủ đề và bài học'}</button>
      </form>
    </section>

    <section className="glass-card">
      <h3 style={{ marginTop: 0 }}>Quan hệ giữa chủ đề</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <select aria-label="Chọn cạnh để sửa" value={relationId} onChange={event => selectRelation(event.target.value)} style={{ ...fieldStyle, maxWidth: 460 }}>
          <option value="">Tạo quan hệ mới</option>
          {relations.map(relation => <option key={relation.id} value={relation.id}>{topics.find(topic => topic.id === relation.source_topic_id)?.title || relation.source_topic_id} → {topics.find(topic => topic.id === relation.target_topic_id)?.title || relation.target_topic_id}</option>)}
        </select>
        {relationId && <button type="button" onClick={() => void run(() => contentGraphApi.deleteRelation(relationId), 'Đã xóa quan hệ.')}>Xóa quan hệ</button>}
      </div>
      <form onSubmit={saveRelation} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={gridStyle}>
          <select aria-label="Chủ đề nguồn" value={relationForm.source_topic_id} onChange={event => setRelationForm({ ...relationForm, source_topic_id: event.target.value })} style={fieldStyle} required>
            <option value="">Chọn chủ đề nguồn</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
          </select>
          <select aria-label="Chủ đề đích" value={relationForm.target_topic_id} onChange={event => setRelationForm({ ...relationForm, target_topic_id: event.target.value })} style={fieldStyle} required>
            <option value="">Chọn chủ đề đích</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
          </select>
          <select aria-label="Loại quan hệ" value={relationForm.relation_type} onChange={event => setRelationForm({ ...relationForm, relation_type: event.target.value as RelationForm['relation_type'] })} style={fieldStyle}>
            <option value="PREREQUISITE">Tiên quyết</option><option value="CAUSAL">Nhân quả</option><option value="CHRONOLOGICAL">Tiếp nối thời gian</option>
          </select>
          <input aria-label="Mastery tối thiểu" type="number" min="0" max="1" step="0.01" value={relationForm.min_mastery_required} onChange={event => setRelationForm({ ...relationForm, min_mastery_required: Number(event.target.value) })} style={fieldStyle} />
        </div>
        <textarea aria-label="Mô tả quan hệ" placeholder="Mô tả quan hệ" value={relationForm.description || ''} onChange={event => setRelationForm({ ...relationForm, description: event.target.value })} style={fieldStyle} rows={2} />
        <button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu quan hệ'}</button>
      </form>
    </section>
  </div>;
}
