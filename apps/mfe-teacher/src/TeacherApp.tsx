import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import QuestionBankPage from './QuestionBankPage';
import TeacherAiAssistantPage from './TeacherAiAssistantPage';
import TeacherClassAssignmentPage from './TeacherClassAssignmentPage';
import TeacherMediaLibraryPage from './TeacherMediaLibraryPage';
import TeacherClassOverviewPage from './TeacherClassOverviewPage';
import {
  Background,
  BackgroundVariant,
  applyNodeChanges,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { DemoAccount, GraphEdge, GraphNode, Period, RelationType, RemoteAppProps, TopicDetail, UserRole } from '@adaptive-history/shared-types';
import {
  createPeriod,
  createRelation,
  createTopic,
  deletePeriod,
  deleteRelation,
  deleteTopic,
  getDemoAccount,
  getGraph,
  getTopic,
  listPeriods,
  listTopics,
  setCurrentRole as setSharedRole,
  updatePeriod,
  updateTopic,
  updateTopicPosition,
  type PeriodInput,
  type RelationInput,
  type TopicInput,
} from '@adaptive-history/shared-api';
import { KNOWLEDGE_GRAPH_COORDINATE_SCALE } from '@adaptive-history/shared-api/layout';
import './TeacherEditor.css';

type EditorNodeData = { code: string; title: string };
type EditorNode = Node<EditorNodeData>;
type LoadState = 'loading' | 'ready' | 'error';
type PeriodValues = { name: string; slug: string; start_year: string; end_year: string; description: string; order_index: string };
type TopicValues = { title: string; code: string; period_id: string; summary: string; content_markdown: string; event_date: string; location: string };
type RelationValues = { source: string; target: string; relation_type: RelationType; min_mastery_required: string; description: string };
type PeriodFormState = { id?: string; values: PeriodValues };
type TopicFormState = { id?: string; values: TopicValues };
type DeleteTarget = { kind: 'period'; id: string; label: string } | { kind: 'topic'; id: string; label: string } | { kind: 'relation'; id: string; label: string };
type FieldErrors = Record<string, string>;

const emptyPeriod: PeriodValues = { name: '', slug: '', start_year: '', end_year: '', description: '', order_index: '0' };
const emptyTopic: TopicValues = { title: '', code: '', period_id: '', summary: '', content_markdown: '', event_date: '', location: '' };
const emptyRelation: RelationValues = { source: '', target: '', relation_type: 'PREREQUISITE', min_mastery_required: '0.60', description: '' };

function apiStatus(error: unknown): number | undefined {
  return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined;
}

function apiMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

function mapFieldError(error: unknown): string | undefined {
  const status = apiStatus(error);
  const message = apiMessage(error).toLocaleLowerCase('vi');
  if (status === 403 || status === 404) return undefined;
  if (status !== 422 && status !== 409) return undefined;
  if (/slug/.test(message)) return 'slug';
  if (/code|mã/.test(message)) return 'code';
  if (/tên thời kỳ|name/.test(message)) return 'name';
  if (/năm bắt đầu|start_year/.test(message)) return 'start_year';
  if (/năm kết thúc|end_year/.test(message)) return 'end_year';
  if (/thứ tự|order_index/.test(message)) return 'order_index';
  if (/tên chủ đề|title/.test(message)) return 'title';
  if (/tóm tắt|summary/.test(message)) return 'summary';
  if (/thời gian|event_date/.test(message)) return 'event_date';
  if (/địa điểm|location/.test(message)) return 'location';
  if (/thời kỳ|period_id/.test(message)) return 'period_id';
  return undefined;
}

function apiNotice(error: unknown, operation: 'save' | 'delete', entity: 'period' | 'topic' | 'relation'): string {
  const status = apiStatus(error);
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu. Danh sách đã được làm mới.';
  if (status === 409 && operation === 'delete') {
    if (entity === 'period') return 'Không thể xóa thời kỳ vì vẫn còn chủ đề liên quan.';
    if (entity === 'topic') return 'Không thể xóa bài học vì vẫn còn cạnh quan hệ. Hãy gỡ các cạnh liên quan trước.';
    return 'Không thể xóa quan hệ vì dữ liệu liên quan.';
  }
  if (status === 409) {
    if (entity === 'period') return 'Slug này đã tồn tại.';
    if (entity === 'topic') return 'Mã bài học này đã tồn tại.';
    return 'Quan hệ giữa hai chủ đề này đã tồn tại.';
  }
  return apiMessage(error);
}

function TopicNode({ data, selected }: NodeProps<EditorNode>) {
  return <div className={`teacher-editor-node${selected ? ' is-selected' : ''}`}>
    <Handle type="target" position={Position.Left} />
    <span className="teacher-editor-node__code">{data.code}</span>
    <strong>{data.title.normalize('NFC')}</strong>
    <Handle type="source" position={Position.Right} />
  </div>;
}

const nodeTypes = { topic: TopicNode };

function EditorToolbar({ onRefresh, refreshing }: { onRefresh: () => void; refreshing: boolean }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return <div className="teacher-editor-toolbar" aria-label="Công cụ canvas">
    <button type="button" onClick={() => void zoomIn()}>Zoom In</button>
    <button type="button" onClick={() => void zoomOut()}>Zoom Out</button>
    <button type="button" onClick={() => void fitView({ padding: 0.15 })}>fitView</button>
    <button type="button" onClick={onRefresh} disabled={refreshing}>{refreshing ? 'Đang tải…' : 'Làm mới'}</button>
  </div>;
}

function FitTeacherGraphAfterMeasure({ nodesLength, periodId, fitRequestId }: {
  nodesLength: number; periodId: string; fitRequestId: number;
}) {
  const { fitView, getNodes } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  useEffect(() => {
    if (!nodesInitialized || nodesLength === 0) return;
    const frame = requestAnimationFrame(() => {
      const measuredNodes = getNodes();
      if (measuredNodes.length > 0) void fitView({ nodes: measuredNodes, padding: 0.15, duration: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [fitView, getNodes, fitRequestId, nodesInitialized, nodesLength, periodId]);
  return null;
}

function KnowledgeGraphCanvas({ nodes, edges, periodId, onRefresh, refreshing, fitRequestId, isTeacher, onDragStart, onDragStop, onNodesChange }: {
  nodes: EditorNode[]; edges: Edge[]; periodId: string; onRefresh: () => void; refreshing: boolean; fitRequestId: number;
  isTeacher: boolean; onDragStart: (node: EditorNode) => void; onDragStop: (node: EditorNode) => void;
  onNodesChange: (changes: Parameters<typeof applyNodeChanges<EditorNode>>[0]) => void;
}) {
  return <ReactFlowProvider>
    <div className="teacher-editor-canvas">
      <ReactFlow key={periodId} nodes={nodes} edges={edges} nodeTypes={nodeTypes}
        fitView fitViewOptions={{ padding: 0.15 }}
        minZoom={0.1} nodesDraggable={isTeacher} nodesConnectable={false} elementsSelectable
        onNodesChange={onNodesChange}
        onNodeDragStart={(_event, node) => onDragStart(node as EditorNode)}
        onNodeDragStop={(_event, node) => onDragStop(node as EditorNode)}>
        <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--history-muted)" />
        <EditorToolbar onRefresh={onRefresh} refreshing={refreshing} />
        <FitTeacherGraphAfterMeasure nodesLength={nodes.length} periodId={periodId} fitRequestId={fitRequestId} />
      </ReactFlow>
    </div>
  </ReactFlowProvider>;
}

export default function TeacherApp({ role = 'TEACHER', activeTab = 'dag', onNavigate }: Partial<RemoteAppProps>) {
  const [currentRole, setCurrentRole] = useState<UserRole>(role || 'TEACHER');
  const isTeacher = currentRole === 'TEACHER';
  const [teacherAccount, setTeacherAccount] = useState<DemoAccount | null>(null);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [periodId, setPeriodId] = useState('');
  const [topics, setTopics] = useState<GraphNode[]>([]);
  const [topicDetails, setTopicDetails] = useState<Record<string, TopicDetail>>({});
  const [nodes, setNodes] = useState<EditorNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [error, setError] = useState('');
  const [fitRequestId, setFitRequestId] = useState(0);
  const [periodForm, setPeriodForm] = useState<PeriodFormState | null>(null);
  const [topicForm, setTopicForm] = useState<TopicFormState | null>(null);
  const [topicDetailLoading, setTopicDetailLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [relationForm, setRelationForm] = useState<RelationValues>(emptyRelation);
  const [relationError, setRelationError] = useState('');
  const [relationFieldErrors, setRelationFieldErrors] = useState<FieldErrors>({});
  const [relations, setRelations] = useState<GraphEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const dragStartPositions = useRef<Record<string, { x: number; y: number }>>({});
  const [positionNotice, setPositionNotice] = useState('');
  const [positionNoticeIsError, setPositionNoticeIsError] = useState(false);

  useEffect(() => {
    if (role) setCurrentRole(role);
  }, [role]);

  useEffect(() => {
    setSharedRole(currentRole);
  }, [currentRole]);

  useEffect(() => {
    if (currentRole !== 'TEACHER') {
      setTeacherAccount(null);
      return;
    }
    let active = true;
    void getDemoAccount('TEACHER').then((account) => { if (active) setTeacherAccount(account); });
    return () => { active = false; };
  }, [currentRole]);

  const loadEditor = useCallback(async (selectedPeriodId?: string) => {
    setLoadState('loading');
    setFitRequestId((current) => current + 1);
    setError('');
    try {
      const availablePeriods = await listPeriods();
      setPeriods(availablePeriods);
      const nextPeriodId = selectedPeriodId && availablePeriods.some((period) => period.id === selectedPeriodId)
        ? selectedPeriodId
        : availablePeriods[0]?.id ?? '';
      setPeriodId(nextPeriodId);
      if (!nextPeriodId) {
        setTopics([]);
        setTopicDetails({});
        setNodes([]);
        setEdges([]);
        setRelations([]);
        setLoadState('ready');
        return;
      }
      const [periodTopics, graph] = await Promise.all([
        listTopics({ period_id: nextPeriodId }),
        getGraph({ period_id: nextPeriodId }),
      ]);
      const details = await Promise.all(periodTopics.map(async (topic) => {
        try { return [topic.id, await getTopic(topic.id)] as const; }
        catch { return null; }
      }));
      setTopics(periodTopics);
      setTopicDetails(Object.fromEntries(details.filter((item): item is NonNullable<typeof item> => item !== null)));
      setNodes(graph.nodes.map((topic) => ({
        id: topic.id,
        type: 'topic',
        position: {
          x: topic.coordinate_x * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
          y: topic.coordinate_y * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
        },
        data: { code: topic.code, title: topic.title },
        style: { width: 202, height: 98 },
      })));
      setEdges(graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--history-muted)', width: 16, height: 16 },
        style: { stroke: 'var(--history-muted)', strokeWidth: 2 },
      })));
      setRelations(graph.edges);
      setLoadState('ready');
    } catch (cause) {
      setLoadState('error');
      const status = apiStatus(cause);
      setError(status === 403 ? 'Bạn không có quyền tải nội dung biên soạn.' : status === 404
        ? 'Không tìm thấy thời kỳ. Danh sách đã được làm mới.'
        : apiMessage(cause));
    }
  }, []);

  useEffect(() => { void loadEditor(); }, [loadEditor]);

  const handleNodesChange = useCallback((changes: Parameters<typeof applyNodeChanges<EditorNode>>[0]) => {
    setNodes((current) => applyNodeChanges(changes, current) as EditorNode[]);
  }, []);

  const handleNodeDragStart = useCallback((node: EditorNode) => {
    dragStartPositions.current[node.id] = { ...node.position };
    setPositionNotice('');
    setPositionNoticeIsError(false);
  }, []);

  const handleNodeDragStop = useCallback(async (node: EditorNode) => {
    if (!isTeacher) return;
    const oldPosition = dragStartPositions.current[node.id] ?? { ...node.position };
    delete dragStartPositions.current[node.id];
    const coordinateX = Math.round(node.position.x / KNOWLEDGE_GRAPH_COORDINATE_SCALE);
    const coordinateY = Math.round(node.position.y / KNOWLEDGE_GRAPH_COORDINATE_SCALE);
    try {
      const saved = await updateTopicPosition(node.id, coordinateX, coordinateY);
      setNodes((current) => current.map((item) => item.id === node.id ? {
        ...item,
        position: {
          x: saved.coordinate_x * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
          y: saved.coordinate_y * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
        },
      } : item));
      setPositionNotice('Đã lưu vị trí chủ đề.');
      setPositionNoticeIsError(false);
    } catch (cause) {
      setNodes((current) => current.map((item) => item.id === node.id ? { ...item, position: oldPosition } : item));
      const status = apiStatus(cause);
      const message = status === 403 ? 'Bạn không có quyền lưu vị trí chủ đề.'
        : status === 404 ? 'Không tìm thấy chủ đề. Đã khôi phục vị trí cũ.'
          : status === 422 ? 'Tọa độ không hợp lệ. Đã khôi phục vị trí cũ.'
            : `Không lưu được vị trí chủ đề. Đã khôi phục vị trí cũ. ${apiMessage(cause)}`;
      setPositionNotice(message);
      setPositionNoticeIsError(true);
    }
  }, [isTeacher]);

  const selectedPeriod = useMemo(() => periods.find((period) => period.id === periodId), [periods, periodId]);
  const selectedPeriodName = selectedPeriod?.name.normalize('NFC');
  const openEditor = activeTab === 'dag' || activeTab === 'editor';

  const openNewPeriod = () => {
    setFieldErrors({});
    setFormError('');
    setPeriodForm({ values: { ...emptyPeriod } });
  };

  const openEditPeriod = () => {
    if (!selectedPeriod) return;
    setFieldErrors({});
    setFormError('');
    setPeriodForm({ id: selectedPeriod.id, values: {
      name: selectedPeriod.name,
      slug: selectedPeriod.slug,
      start_year: String(selectedPeriod.start_year),
      end_year: String(selectedPeriod.end_year),
      description: selectedPeriod.description ?? '',
      order_index: String(selectedPeriod.order_index),
    } });
  };

  const openNewTopic = () => {
    setFieldErrors({});
    setFormError('');
    setTopicForm({ values: { ...emptyTopic, period_id: periodId } });
  };

  const openEditTopic = async (id: string) => {
    setFieldErrors({});
    setFormError('');
    setTopicForm({ id, values: { ...emptyTopic, period_id: periodId } });
    setTopicDetailLoading(true);
    try {
      const detail = await getTopic(id);
      setTopicForm({ id, values: {
        title: detail.title,
        code: detail.code,
        period_id: detail.period_id,
        summary: detail.summary,
        content_markdown: detail.content_markdown ?? '',
        event_date: detail.event_date ?? '',
        location: detail.location ?? '',
      } });
    } catch (cause) {
      const status = apiStatus(cause);
      setFormError(status === 403 ? 'Bạn không có quyền mở nội dung này.' : status === 404
        ? 'Không tìm thấy bài học. Danh sách đã được tải lại.'
        : apiMessage(cause));
      if (status === 404) void loadEditor(periodId);
    } finally {
      setTopicDetailLoading(false);
    }
  };

  const submitPeriod = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isTeacher || !periodForm) return;
    setBusy(true);
    setFieldErrors({});
    setFormError('');
    const input: PeriodInput = {
      name: periodForm.values.name,
      slug: periodForm.values.slug,
      start_year: Number(periodForm.values.start_year),
      end_year: Number(periodForm.values.end_year),
      description: periodForm.values.description || null,
      order_index: Number(periodForm.values.order_index || 0),
    };
    try {
      if (periodForm.id) await updatePeriod(periodForm.id, input);
      else await createPeriod(input);
      setPeriodForm(null);
      await loadEditor(periodId);
    } catch (cause) {
      const field = mapFieldError(cause);
      if (field) setFieldErrors({ [field]: statusMessage(cause, field) });
      else setFormError(apiNotice(cause, 'save', 'period'));
      if (apiStatus(cause) === 404) await loadEditor(periodId);
    } finally {
      setBusy(false);
    }
  };

  const submitTopic = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isTeacher || !topicForm || topicDetailLoading) return;
    setBusy(true);
    setFieldErrors({});
    setFormError('');
    const input: TopicInput = {
      title: topicForm.values.title,
      code: topicForm.values.code,
      period_id: topicForm.values.period_id,
      summary: topicForm.values.summary,
      content_markdown: topicForm.values.content_markdown || null,
      event_date: topicForm.values.event_date || null,
      location: topicForm.values.location || null,
    };
    try {
      if (topicForm.id) await updateTopic(topicForm.id, input);
      else await createTopic(input);
      setTopicForm(null);
      await loadEditor(periodId);
    } catch (cause) {
      const field = mapFieldError(cause);
      if (field) setFieldErrors({ [field]: statusMessage(cause, field) });
      else setFormError(apiNotice(cause, 'save', 'topic'));
      if (apiStatus(cause) === 404) await loadEditor(periodId);
    } finally {
      setBusy(false);
    }
  };

  const submitRelation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isTeacher) return;
    setRelationError('');
    setRelationFieldErrors({});

    if (!relationForm.source) {
      setRelationFieldErrors({ source: 'Chủ đề nguồn là bắt buộc.' });
      return;
    }
    if (!relationForm.target) {
      setRelationFieldErrors({ target: 'Chủ đề đích là bắt buộc.' });
      return;
    }
    if (relationForm.source === relationForm.target) {
      setRelationError('Không thể tạo quan hệ từ một chủ đề đến chính nó.');
      setRelationFieldErrors({ target: 'Chủ đề đích không được trùng chủ đề nguồn.' });
      return;
    }

    const mastery = Number(relationForm.min_mastery_required);
    if (!Number.isFinite(mastery) || mastery < 0 || mastery > 1) {
      setRelationFieldErrors({ min_mastery_required: 'Mức độ yêu cầu phải nằm trong khoảng từ 0 đến 1.' });
      return;
    }

    setBusy(true);
    const input: RelationInput = {
      source: relationForm.source,
      target: relationForm.target,
      relation_type: relationForm.relation_type,
      min_mastery_required: mastery,
      description: relationForm.description.trim() || null,
    };

    try {
      await createRelation(input);
      setRelationForm({ ...emptyRelation, source: '', target: '', relation_type: 'PREREQUISITE', min_mastery_required: '0.60', description: '' });
      setRelationError('');
      setRelationFieldErrors({});
      await loadEditor(periodId);
    } catch (cause) {
      const status = apiStatus(cause);
      const message = apiMessage(cause);
      if (status === 422) {
        setRelationError(message || 'Không thể tạo quan hệ vì gây ra chu trình lặp trong cây tri thức.');
      } else if (status === 409) {
        setRelationError(message || 'Quan hệ giữa hai chủ đề này đã tồn tại.');
      } else {
        setRelationError(message);
      }
    } finally {
      setBusy(false);
    }
  };

  const removeTarget = async () => {
    if (!deleteTarget || !isTeacher) return;
    setBusy(true);
    setFormError('');
    try {
      if (deleteTarget.kind === 'period') await deletePeriod(deleteTarget.id);
      else if (deleteTarget.kind === 'topic') await deleteTopic(deleteTarget.id);
      else await deleteRelation(deleteTarget.id);
      setDeleteTarget(null);
      setTopicForm(null);
      await loadEditor(periodId);
    } catch (cause) {
      const status = apiStatus(cause);
      setFormError(apiNotice(cause, 'delete', deleteTarget.kind));
      if (status === 404) {
        await loadEditor(periodId);
      }
    } finally {
      setBusy(false);
    }
  };

  if (!openEditor) {
    if (activeTab === 'heatmap' || activeTab === 'report' || activeTab === 'reports' || activeTab === 'bao-cao' || activeTab === 'tong-quan') {
      return <TeacherClassOverviewPage onNavigate={onNavigate} />;
    }
    if (activeTab === 'library' || activeTab === 'media' || activeTab === 'tu-lieu') {
      return <TeacherMediaLibraryPage onNavigate={onNavigate} />;
    }
    if (activeTab === 'classes' || activeTab === 'assign' || activeTab === 'assignment' || activeTab === 'lop-hoc') {
      return <TeacherClassAssignmentPage onNavigate={onNavigate} />;
    }
    if (activeTab === 'assistant' || activeTab === 'ai' || activeTab === 'tutor' || activeTab === 'tro-ly') {
      return <TeacherAiAssistantPage onNavigate={onNavigate} />;
    }
    if (activeTab === 'bank' || activeTab === 'questions' || activeTab === 'question-bank') {
      return <QuestionBankPage onNavigate={onNavigate} />;
    }
    return <div data-remote="mfe-teacher" />;
  }

  return <main className="teacher-editor-page">
    <header className="teacher-editor-heading">
      <div>
        <span className="teacher-editor-eyebrow">KHÔNG GIAN GIÁO VIÊN</span>
        <h1>Biên soạn cây sự kiện</h1>
        <p>Quản lý chương lịch sử, chủ đề và nội dung bài học.</p>
      </div>
      <div className="teacher-editor-account-card">
        <div className="teacher-editor-account-header">
          <span className="teacher-editor-account-tag">TÀI KHOẢN</span>
          <span className={`teacher-editor-role-badge teacher-editor-role-badge--${currentRole.toLowerCase()}`}>
            {isTeacher ? 'Giáo viên (TEACHER)' : 'Học sinh (STUDENT)'}
          </span>
        </div>
        <div className="teacher-editor-account-name">
          <strong>{isTeacher ? (teacherAccount?.full_name ? `Cô ${teacherAccount.full_name}` : 'Cô Nguyễn Thị Mai') : 'Nguyễn Minh Anh'}</strong>
          <span>{isTeacher ? 'THPT Chuyên Hà Nội - Amsterdam' : 'THPT Nguyễn Du'}</span>
        </div>
        <div className="teacher-editor-account-toggle-row">
          <button
            type="button"
            className="teacher-editor-role-toggle-btn"
            onClick={() => setCurrentRole(currentRole === 'TEACHER' ? 'STUDENT' : 'TEACHER')}
            title="Bấm để chuyển đổi vai trò kiểm tra mở/khóa quyền"
          >
            Đổi vai trò: {isTeacher ? 'Học sinh (STUDENT)' : 'Giáo viên (TEACHER)'}
          </button>
        </div>
      </div>
    </header>

    {!isTeacher && (
      <div className="teacher-editor-student-notice" role="status">
        <strong>Chế độ xem Học sinh (STUDENT):</strong> Toàn bộ các nút tạo, sửa, xóa và kéo thả lưu tọa độ đã được khóa bảo vệ. Nhấn "Đổi vai trò: Giáo viên (TEACHER)" ở thẻ Tài khoản bên phải để mở khóa.
      </div>
    )}

    <section className="teacher-editor-crud-panel" aria-labelledby="teacher-periods-title">
      <h2 id="teacher-periods-title" className="teacher-editor-section-title">Chủ đề, chương &amp; bài học</h2>
      <div className="teacher-editor-period-row">
        <label htmlFor="teacher-editor-period">Chương / thời kỳ</label>
        <select id="teacher-editor-period" value={periodId} onChange={(event) => void loadEditor(event.target.value)} disabled={loadState === 'loading' && periods.length === 0}>
          {periods.length === 0 && <option value="">Chưa có thời kỳ</option>}
          {periods.map((period) => <option key={period.id} value={period.id}>{period.name.normalize('NFC')}</option>)}
        </select>
        <span className="teacher-editor-period-years">{selectedPeriod ? `${selectedPeriod.start_year} — ${selectedPeriod.end_year}` : ''}</span>
      </div>
      <div className="teacher-editor-period-actions">
        {isTeacher && <>
          <button type="button" onClick={openNewPeriod}>+ Chương</button>
          <button type="button" onClick={openEditPeriod} disabled={!selectedPeriod}>Sửa chương</button>
          <button type="button" onClick={() => selectedPeriod && setDeleteTarget({ kind: 'period', id: selectedPeriod.id, label: selectedPeriod.name })} disabled={!selectedPeriod}>Xóa chương</button>
          <button type="button" onClick={openNewTopic} disabled={!periodId}>+ Chủ đề</button>
          <button type="button" className="teacher-editor-button-primary" onClick={openNewTopic} disabled={!periodId}>+ Bài học</button>
        </>}
      </div>
      {loadState === 'error' && <div className="teacher-editor-state teacher-editor-state--error" role="alert"><p>{error}</p><button type="button" onClick={() => void loadEditor(periodId)}>Thử lại</button></div>}
      {loadState === 'loading' && <p className="teacher-editor-state" role="status">Đang tải bài học…</p>}
      {loadState === 'ready' && periods.length === 0 && <p className="teacher-editor-state">Chưa có thời kỳ nào. Tạo thời kỳ để bắt đầu.</p>}
      {loadState === 'ready' && periods.length > 0 && topics.length === 0 && <p className="teacher-editor-state">Thời kỳ này chưa có bài học.</p>}
      {loadState === 'ready' && topics.length > 0 && <div className="teacher-editor-table-wrap">
        <table className="teacher-editor-table">
          <thead><tr><th>Bài học</th><th>Niên đại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{topics.map((topic) => <tr key={topic.id}>
            <td><span className="teacher-editor-table-code">{topic.code}</span><strong>{topic.title.normalize('NFC')}</strong></td>
            <td>{topicDetails[topic.id]?.event_date ?? '—'}</td>
            <td>—</td>
            <td className="teacher-editor-table-actions">{isTeacher && <>
              <button type="button" onClick={() => void openEditTopic(topic.id)}>Sửa</button>
              <button type="button" onClick={() => setDeleteTarget({ kind: 'topic', id: topic.id, label: topic.title })}>Xóa</button>
            </>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <p className="teacher-editor-help">Xóa thời kỳ hoặc bài học có liên kết cần xác nhận và xử lý các quan hệ phụ thuộc trước.</p>
    </section>

    <section className="teacher-editor-workspace" aria-label="Canvas cây sự kiện">
      <div className="teacher-editor-workspace-heading"><div><span>CANVAS CÂY SỰ KIỆN</span><h2>{selectedPeriod?.name.normalize('NFC') ?? 'Chọn thời kỳ'}</h2></div><span>{nodes.length} bài học · {edges.length} cạnh</span></div>
      {loadState === 'loading' && <div className="teacher-editor-canvas-state" role="status">Đang tải sơ đồ…</div>}
      {loadState === 'error' && <div className="teacher-editor-canvas-state teacher-editor-state--error" role="alert"><p>{error}</p><button type="button" onClick={() => void loadEditor(periodId)}>Thử lại</button></div>}
      {loadState === 'ready' && nodes.length === 0 && <div className="teacher-editor-canvas-state">Chưa có dữ liệu để hiển thị.</div>}
      {positionNotice && <p className="teacher-editor-save-notice" role={positionNoticeIsError ? 'alert' : 'status'}>{positionNotice}</p>}
      {loadState === 'ready' && nodes.length > 0 && <KnowledgeGraphCanvas nodes={nodes} edges={edges} periodId={periodId} onRefresh={() => void loadEditor(periodId)} refreshing={false} fitRequestId={fitRequestId} isTeacher={isTeacher} onDragStart={handleNodeDragStart} onDragStop={handleNodeDragStop} onNodesChange={handleNodesChange} />}
    </section>

    <section className="teacher-editor-crud-panel teacher-editor-relations-panel" aria-labelledby="teacher-relations-title">
      <h2 id="teacher-relations-title" className="teacher-editor-section-title">Quản lý quan hệ tiên quyết</h2>
      {isTeacher && (
        <form className="teacher-editor-form teacher-editor-relation-form" onSubmit={(event) => void submitRelation(event)}>
          {relationError && (
            <p className="teacher-editor-form-error teacher-editor-relation-error" role="alert">
              {relationError}
            </p>
          )}
          <label>
            Chủ đề nguồn
            <select
              id="teacher-editor-relation-source"
              required
              value={relationForm.source}
              onChange={(e) => {
                const nextSource = e.target.value;
                setRelationForm((prev) => ({
                  ...prev,
                  source: nextSource,
                  target: prev.target === nextSource ? '' : prev.target,
                }));
                setRelationError('');
                setRelationFieldErrors({});
              }}
              aria-invalid={Boolean(relationFieldErrors.source)}
            >
              <option value="">-- Chọn chủ đề nguồn --</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>{t.code} - {t.title.normalize('NFC')}</option>
              ))}
            </select>
            {relationFieldErrors.source && <small>{relationFieldErrors.source}</small>}
          </label>

          <label>
            Loại quan hệ
            <select
              id="teacher-editor-relation-type"
              value={relationForm.relation_type}
              onChange={(e) => setRelationForm((prev) => ({ ...prev, relation_type: e.target.value as RelationType }))}
            >
              <option value="PREREQUISITE">PREREQUISITE (Tiên quyết)</option>
            </select>
          </label>

          <label>
            Chủ đề đích
            <select
              id="teacher-editor-relation-target"
              required
              value={relationForm.target}
              onChange={(e) => {
                setRelationForm((prev) => ({ ...prev, target: e.target.value }));
                setRelationError('');
                setRelationFieldErrors({});
              }}
              aria-invalid={Boolean(relationFieldErrors.target)}
            >
              <option value="">-- Chọn chủ đề đích --</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === relationForm.source}>
                  {t.code} - {t.title.normalize('NFC')}{t.id === relationForm.source ? ' (Trùng nguồn)' : ''}
                </option>
              ))}
            </select>
            {relationFieldErrors.target && <small>{relationFieldErrors.target}</small>}
          </label>

          <label>
            Mức độ yêu cầu (min_mastery_required)
            <input
              id="teacher-editor-relation-mastery"
              type="number"
              step="0.05"
              min="0"
              max="1"
              required
              value={relationForm.min_mastery_required}
              onChange={(e) => setRelationForm((prev) => ({ ...prev, min_mastery_required: e.target.value }))}
              aria-invalid={Boolean(relationFieldErrors.min_mastery_required)}
            />
            {relationFieldErrors.min_mastery_required && <small>{relationFieldErrors.min_mastery_required}</small>}
          </label>

          <label className="teacher-editor-form-wide">
            Mô tả quan hệ
            <input
              id="teacher-editor-relation-desc"
              maxLength={500}
              placeholder="Mô tả mối liên hệ giữa hai bài học..."
              value={relationForm.description}
              onChange={(e) => setRelationForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </label>

          <div className="teacher-editor-form-actions teacher-editor-form-wide">
            <button
              type="submit"
              className="teacher-editor-button-primary"
              disabled={busy || !isTeacher || !relationForm.source || !relationForm.target || relationForm.source === relationForm.target}
            >
              {busy ? 'Đang thêm…' : '+ Thiết lập quan hệ'}
            </button>
          </div>
        </form>
      )}

      <h3 className="teacher-editor-subtitle">Danh sách quan hệ hiện có ({relations.length})</h3>
      {relations.length === 0 ? (
        <p className="teacher-editor-state">Thời kỳ này chưa có quan hệ nào giữa các bài học.</p>
      ) : (
        <div className="teacher-editor-table-wrap">
          <table className="teacher-editor-table">
            <thead>
              <tr>
                <th style={{ minWidth: 150 }}>Nguồn</th>
                <th style={{ minWidth: 130 }}>Loại quan hệ</th>
                <th style={{ minWidth: 150 }}>Đích</th>
                <th style={{ minWidth: 70 }}>Yêu cầu</th>
                <th style={{ minWidth: 160 }}>Mô tả</th>
                <th style={{ minWidth: 80 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {relations.map((rel) => {
                const srcTopic = topics.find((t) => t.id === rel.source);
                const tgtTopic = topics.find((t) => t.id === rel.target);
                return (
                  <tr key={rel.id}>
                    <td>
                      <span className="teacher-editor-table-code">{srcTopic?.code ?? rel.source}</span>
                      <strong>{srcTopic?.title.normalize('NFC') ?? rel.source}</strong>
                    </td>
                    <td>
                      <span className="teacher-editor-relation-badge" title="Tiên quyết (PREREQUISITE)">
                        Tiên quyết
                      </span>
                    </td>
                    <td>
                      <span className="teacher-editor-table-code">{tgtTopic?.code ?? rel.target}</span>
                      <strong>{tgtTopic?.title.normalize('NFC') ?? rel.target}</strong>
                    </td>
                    <td>{rel.min_mastery_required}</td>
                    <td>{rel.description || '—'}</td>
                    <td className="teacher-editor-table-actions">
                      {isTeacher && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'relation',
                              id: rel.id,
                              label: `${srcTopic?.code ?? rel.source} → ${tgtTopic?.code ?? rel.target}`,
                            })
                          }
                          disabled={busy}
                        >
                          Xóa
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>

    {topicForm && <section className="teacher-editor-topic-form-panel" aria-labelledby="teacher-topic-form-title">
      <h2 id="teacher-topic-form-title" className="teacher-editor-section-title">{topicForm.id ? 'Sửa bài học & tư liệu' : 'Thêm bài học'}</h2>
      {topicDetailLoading ? <p className="teacher-editor-state" role="status">Đang tải chi tiết bài học…</p> : <form className="teacher-editor-form" onSubmit={(event) => void submitTopic(event)}>
        {formError && <p className="teacher-editor-form-error" role="alert">{formError}</p>}
        <label>Tên bài học <input required maxLength={200} value={topicForm.values.title} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, title: event.target.value } })} aria-invalid={Boolean(fieldErrors.title)} />{fieldErrors.title && <small>{fieldErrors.title}</small>}</label>
        <label>Mã bài học <input required maxLength={50} value={topicForm.values.code} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, code: event.target.value } })} aria-invalid={Boolean(fieldErrors.code)} />{fieldErrors.code && <small>{fieldErrors.code}</small>}</label>
        <label>Thời kỳ <select required value={topicForm.values.period_id} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, period_id: event.target.value } })} aria-invalid={Boolean(fieldErrors.period_id)}><option value="">Chọn thời kỳ</option>{periods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}</select>{fieldErrors.period_id && <small>{fieldErrors.period_id}</small>}</label>
        <label>Niên đại <input maxLength={50} value={topicForm.values.event_date} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, event_date: event.target.value } })} aria-invalid={Boolean(fieldErrors.event_date)} />{fieldErrors.event_date && <small>{fieldErrors.event_date}</small>}</label>
        <label>Địa danh <input maxLength={150} value={topicForm.values.location} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, location: event.target.value } })} aria-invalid={Boolean(fieldErrors.location)} />{fieldErrors.location && <small>{fieldErrors.location}</small>}</label>
        <label className="teacher-editor-form-wide">Tóm tắt <textarea required value={topicForm.values.summary} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, summary: event.target.value } })} aria-invalid={Boolean(fieldErrors.summary)} />{fieldErrors.summary && <small>{fieldErrors.summary}</small>}</label>
        <label className="teacher-editor-form-wide">Nội dung Markdown
          <textarea className="teacher-editor-markdown-input" value={topicForm.values.content_markdown} onChange={(event) => setTopicForm({ ...topicForm, values: { ...topicForm.values, content_markdown: event.target.value } })} />
        </label>
        <section className="teacher-editor-markdown-preview teacher-editor-form-wide" aria-label="Xem trước Markdown"><h3>Xem trước</h3>{topicForm.values.content_markdown.trim() ? <ReactMarkdown>{topicForm.values.content_markdown}</ReactMarkdown> : <p>Nhập nội dung Markdown để xem trước.</p>}</section>
        <div className="teacher-editor-form-actions teacher-editor-form-wide"><button type="submit" className="teacher-editor-button-primary" disabled={busy || topicDetailLoading}>{busy ? 'Đang lưu…' : 'Lưu bài học'}</button><button type="button" onClick={() => setTopicForm(null)} disabled={busy}>Hủy</button>{topicForm.id && <button type="button" className="teacher-editor-button-danger" onClick={() => { const selected = topics.find((topic) => topic.id === topicForm.id); if (selected) setDeleteTarget({ kind: 'topic', id: selected.id, label: selected.title }); }} disabled={busy}>Xóa bài học</button>}</div>
      </form>}
    </section>}

    {periodForm && <div className="teacher-editor-modal-backdrop" role="presentation"><section className="teacher-editor-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-period-form-title">
      <h2 id="teacher-period-form-title" className="teacher-editor-section-title">{periodForm.id ? 'Sửa chương' : 'Thêm chương'}</h2>
      <form className="teacher-editor-form teacher-editor-period-form" onSubmit={(event) => void submitPeriod(event)}>
        {formError && <p className="teacher-editor-form-error teacher-editor-form-wide" role="alert">{formError}</p>}
        <label>Tên thời kỳ <input required maxLength={150} value={periodForm.values.name} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, name: event.target.value } })} aria-invalid={Boolean(fieldErrors.name)} />{fieldErrors.name && <small>{fieldErrors.name}</small>}</label>
        <label>Slug <input required maxLength={150} value={periodForm.values.slug} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, slug: event.target.value } })} aria-invalid={Boolean(fieldErrors.slug)} />{fieldErrors.slug && <small>{fieldErrors.slug}</small>}</label>
        <label>Năm bắt đầu <input type="number" step="1" required value={periodForm.values.start_year} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, start_year: event.target.value } })} aria-invalid={Boolean(fieldErrors.start_year)} />{fieldErrors.start_year && <small>{fieldErrors.start_year}</small>}</label>
        <label>Năm kết thúc <input type="number" step="1" required min={periodForm.values.start_year || undefined} value={periodForm.values.end_year} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, end_year: event.target.value } })} aria-invalid={Boolean(fieldErrors.end_year)} />{fieldErrors.end_year && <small>{fieldErrors.end_year}</small>}</label>
        <label className="teacher-editor-form-wide">Mô tả <textarea value={periodForm.values.description} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, description: event.target.value } })} /></label>
        <label>Thứ tự <input type="number" step="1" value={periodForm.values.order_index} onChange={(event) => setPeriodForm({ ...periodForm, values: { ...periodForm.values, order_index: event.target.value } })} aria-invalid={Boolean(fieldErrors.order_index)} />{fieldErrors.order_index && <small>{fieldErrors.order_index}</small>}</label>
        <div className="teacher-editor-form-actions teacher-editor-form-wide"><button type="submit" className="teacher-editor-button-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thời kỳ'}</button><button type="button" onClick={() => setPeriodForm(null)} disabled={busy}>Hủy</button>{periodForm.id && <button type="button" className="teacher-editor-button-danger" onClick={() => { const selected = periods.find((period) => period.id === periodForm.id); if (selected) setDeleteTarget({ kind: 'period', id: selected.id, label: selected.name }); }} disabled={busy}>Xóa thời kỳ</button>}</div>
      </form>
    </section></div>}

    {deleteTarget && <div className="teacher-editor-modal-backdrop" role="presentation"><section className="teacher-editor-modal teacher-editor-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-delete-title">
      <h2 id="teacher-delete-title" className="teacher-editor-section-title">Xác nhận xóa</h2>
      <p>Bạn có chắc muốn xóa “{deleteTarget.label}” không? Nếu còn dữ liệu phụ thuộc, hệ thống sẽ từ chối thao tác.</p>
      {formError && <p className="teacher-editor-form-error" role="alert">{formError}</p>}
      <div className="teacher-editor-form-actions"><button type="button" className="teacher-editor-button-danger" onClick={() => void removeTarget()} disabled={busy}>{busy ? 'Đang xóa…' : 'Xóa'}</button><button type="button" onClick={() => { setDeleteTarget(null); setFormError(''); }} disabled={busy}>Hủy</button></div>
    </section></div>}
  </main>;
}

function statusMessage(error: unknown, field: string): string {
  if (apiStatus(error) === 409) return field === 'slug' || field === 'code' ? 'Giá trị này đã tồn tại.' : apiMessage(error);
  return apiMessage(error);
}
