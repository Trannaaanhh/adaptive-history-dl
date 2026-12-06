import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { contentGraphApi, type GraphDto, type PeriodDto, type RelationDto, type TopicDto } from '../../mfe-portal/src/contentGraphApi';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import TeacherEventEditorView from './TeacherEventEditorView';

export type PeriodForm = Omit<PeriodDto, 'id'>;
export type TopicForm = Omit<TopicDto, 'id' | 'created_by'>;
export type RelationForm = Omit<RelationDto, 'id'>;

const emptyPeriod: PeriodForm = { name: '', slug: '', start_year: 1945, end_year: 1954, description: '', order_index: 0 };
const emptyTopic: TopicForm = { period_id: '', code: '', title: '', summary: '', content_markdown: '', source_reference: '', event_date: '', location: '', coordinate_x: 0, coordinate_y: 0 };
const emptyRelation: RelationForm = { source_topic_id: '', target_topic_id: '', relation_type: 'PREREQUISITE', min_mastery_required: 0.6, description: '' };

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Không thực hiện được yêu cầu.';
}

export default function TeacherKnowledgeGraphPage(props: Partial<RemoteAppProps>) {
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
  const [loading, setLoading] = useState(true);
  const [loadingTopic, setLoadingTopic] = useState(false);
  const topicRequest = useRef(0);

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
      .catch(reason => { if (active) setError(errorText(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; topicRequest.current++; };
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
      return true;
    } catch (reason) {
      setError(errorText(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const savePeriod = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if(!periodForm.name.trim()||!periodForm.slug.trim()||periodForm.start_year>periodForm.end_year){setError('Nhập tên, mã thời kỳ và năm bắt đầu không lớn hơn năm kết thúc.');return Promise.resolve(false);}
    const action = periodId && periods.some(period => period.id === periodId)
      ? contentGraphApi.updatePeriod(periodId, periodForm)
      : contentGraphApi.createPeriod(periodForm);
    return run(() => action, 'Đã lưu thời kỳ.');
  };

  const saveTopic = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if(!topicForm.title.trim()||!topicForm.code.trim()||!topicForm.summary.trim()){setError('Tên, mã và tóm tắt chủ đề không được chỉ chứa khoảng trắng.');return Promise.resolve(false);}
    const action = topicId
      ? contentGraphApi.updateTopic(topicId, { ...topicForm, period_id: topicForm.period_id || periodId })
      : contentGraphApi.createTopic({ ...topicForm, period_id: topicForm.period_id || periodId });
    return run(async () => { const saved = await action; setTopicId(saved.id); }, 'Đã lưu chủ đề và nội dung bài học.');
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
    const request = ++topicRequest.current;
    setTopicId(id);
    setLoadingTopic(Boolean(id));
    if (!id) {
      setTopicForm({ ...emptyTopic, period_id: periodId });
      return;
    }
    try {
      const topic = await contentGraphApi.topic(id);
      if (request !== topicRequest.current) return;
      setTopicForm({
        period_id: topic.period_id, code: topic.code, title: topic.title, summary: topic.summary,
        content_markdown: topic.content_markdown || '', source_reference: topic.source_reference || '', event_date: topic.event_date || '', location: topic.location || '',
        coordinate_x: topic.coordinate_x, coordinate_y: topic.coordinate_y,
      });
      setError('');
    } catch (reason) {
      if (request === topicRequest.current) setError(errorText(reason));
    } finally {
      if (request === topicRequest.current) setLoadingTopic(false);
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

  return <TeacherEventEditorView {...props}
    periods={periods} topics={topics} relations={relations} graph={graph} periodTopics={periodTopics}
    periodId={periodId} topicId={topicId} relationId={relationId}
    periodForm={periodForm} topicForm={topicForm} relationForm={relationForm}
    setPeriodForm={setPeriodForm} setTopicForm={setTopicForm} setRelationForm={setRelationForm}
    selectPeriod={selectPeriod} selectTopic={selectTopic} selectRelation={selectRelation}
    savePeriod={savePeriod} saveTopic={saveTopic} saveRelation={saveRelation}
    newPeriod={() => { setPeriodId(''); setPeriodForm(emptyPeriod); }}
    busy={busy} loading={loading} loadingTopic={loadingTopic} error={error} notice={notice}
    setError={setError} setNotice={setNotice} run={run}
  />;
}
