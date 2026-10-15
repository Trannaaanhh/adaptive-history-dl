import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useOnViewportChange,
  useReactFlow,
  useNodesInitialized,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { DemoAccount, GraphNode, Period, RemoteAppProps, TopicDetail, TopicLearningProgress } from '@adaptive-history/shared-types';
import { getDemoAccount, getGraph, getStudentTopicProgress, getTopic, listPeriods } from '@adaptive-history/shared-api';
import { KNOWLEDGE_GRAPH_COORDINATE_SCALE } from '@adaptive-history/shared-api/layout';
import './KnowledgeMapPage.css';

type MapProps = Pick<RemoteAppProps, 'onNavigate'>;
type MapNodeData = { title: string; year: string; completionPercent: number | null; status: TopicLearningProgress['status'] | 'available' };
type RequestState = 'loading' | 'ready' | 'error';

function KnowledgeTopicNode({ data, selected }: NodeProps<Node<MapNodeData>>) {
  return <div className={`knowledge-flow-node${selected ? ' selected' : ''}`}>
    <Handle type="target" position={Position.Left} />
    <strong className="knowledge-flow-node__title">{data.title}</strong>
    <small className="knowledge-flow-node__year">{data.year}</small>
    {data.completionPercent != null
      ? <strong className="knowledge-flow-node__completion">{data.completionPercent}%</strong>
      : data.status === 'locked' && <strong className="knowledge-flow-node__completion">Khóa</strong>}
    <Handle type="source" position={Position.Right} />
  </div>;
}

const nodeTypes = { topic: KnowledgeTopicNode };

function KnowledgeMapViewport({ nodesLength, periodId, fitRequestId }: {
  nodesLength: number; periodId: string; fitRequestId: number;
}) {
  const { fitView } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  useEffect(() => {
    if (!nodesInitialized || nodesLength === 0) return;
    const frame = requestAnimationFrame(() => {
      void fitView({ padding: 0.15, duration: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [fitRequestId, fitView, nodesInitialized, nodesLength, periodId]);
  return null;
}

function KnowledgeMapCanvasToolbar() {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const [zoom, setZoom] = useState(100);
  useOnViewportChange({ onChange: (viewport) => setZoom(Math.round(viewport.zoom * 100)) });
  return <div className="knowledge-map-canvas-toolbar" aria-label="Điều khiển bản đồ">
    <span>{zoom}%</span>
    <button onClick={() => void zoomOut()} aria-label="Thu nhỏ">−</button>
    <button onClick={() => void zoomIn()} aria-label="Phóng to">+</button>
    <button onClick={() => void fitView({ padding: 0.15, duration: 0 })}>Về trung tâm</button>
  </div>;
}

const toFlowNode = (node: GraphNode, detail?: TopicDetail, progress?: TopicLearningProgress): Node<MapNodeData> => ({
  id: node.id,
  type: 'topic',
  position: {
    x: node.coordinate_x * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
    y: node.coordinate_y * KNOWLEDGE_GRAPH_COORDINATE_SCALE,
  },
  data: {
    title: node.title,
    year: detail?.event_date?.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? '',
    completionPercent: progress?.completion_percent ?? null,
    status: progress?.status ?? 'available',
  },
  className: `knowledge-flow-node--${progress?.status ?? 'available'}`,
  style: { width: 202, height: 98 },
});

export default function KnowledgeMapPage({ onNavigate }: MapProps) {
  const [periods, setPeriods] = useState<Period[]>([]);
  const [studentAccount, setStudentAccount] = useState<DemoAccount | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>([]);
  const [topicDetails, setTopicDetails] = useState<Record<string, TopicDetail>>({});
  const [learningProgress, setLearningProgress] = useState<TopicLearningProgress[]>([]);
  const [graphEdges, setGraphEdges] = useState<Edge[]>([]);
  const [periodState, setPeriodState] = useState<RequestState>('loading');
  const [graphState, setGraphState] = useState<RequestState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [fitRequestId, setFitRequestId] = useState(0);
  const [graphReloadId, setGraphReloadId] = useState(0);

  const loadPeriods = useCallback(async () => {
    setPeriodState('loading');
    setErrorMessage('');
    try {
      const result = await listPeriods();
      setPeriods(result);
      setSelectedPeriodId((current) => result.some((period) => period.id === current)
        ? current
        : result[0]?.id ?? '');
      setPeriodState('ready');
    } catch (error) {
      setPeriodState('error');
      setErrorMessage(error instanceof Error ? error.message : 'Không thể tải danh sách thời kỳ.');
    }
  }, []);

  useEffect(() => { void loadPeriods(); }, [loadPeriods]);

  useEffect(() => {
    let active = true;
    getDemoAccount('STUDENT').then((account) => { if (active) setStudentAccount(account); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (periodState !== 'ready' || !selectedPeriodId || !studentAccount) return;
    let active = true;
    setFitRequestId((requestId) => requestId + 1);
    setGraphState('loading');
    setGraphNodes([]);
    setTopicDetails({});
    setLearningProgress([]);
    setGraphEdges([]);
    setErrorMessage('');
    getGraph({ period_id: selectedPeriodId }).then((graph) => {
      if (!active) return;
      setGraphNodes(graph.nodes);
      setGraphEdges(graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, color: '#746a5f', width: 16, height: 16 },
        style: { stroke: '#746a5f', strokeWidth: 2 },
      })));
      setSelectedNodeId((current) => graph.nodes.some((node) => node.id === current) ? current : graph.nodes[0]?.id ?? '');
      setGraphState('ready');
      void getStudentTopicProgress(studentAccount.id, { period_id: selectedPeriodId }).then((progress) => {
        if (active) setLearningProgress(progress);
      }).catch(() => { if (active) setLearningProgress([]); });
    }).catch((error: unknown) => {
      if (!active) return;
      setGraphState('error');
      setErrorMessage(error instanceof Error ? error.message : 'Không thể tải bản đồ tri thức.');
    });
    return () => { active = false; };
  }, [graphReloadId, periodState, selectedPeriodId, studentAccount]);

  useEffect(() => {
    if (!graphNodes.some((node) => node.id === selectedNodeId) || topicDetails[selectedNodeId]) return;
    let active = true;
    void getTopic(selectedNodeId).then((detail) => {
      if (active) setTopicDetails((current) => ({ ...current, [selectedNodeId]: detail }));
    }).catch(() => { /* Keep the graph usable if a node has no topic detail. */ });
    return () => { active = false; };
  }, [graphNodes, selectedNodeId, topicDetails]);

  const currentPeriod = periods.find((period) => period.id === selectedPeriodId);
  const nodes = useMemo(() => graphNodes.map((node) => toFlowNode(
    node,
    topicDetails[node.id],
    learningProgress.find((progress) => progress.topic_id === node.id),
  )), [graphNodes, learningProgress, topicDetails]);
  const selectedNode = graphNodes.find((node) => node.id === selectedNodeId);
  const selectedTopicDetail = selectedNode ? topicDetails[selectedNode.id] : undefined;
  const selectedProgress = selectedNode
    ? learningProgress.find((progress) => progress.topic_id === selectedNode.id)
    : undefined;
  const prerequisites = selectedNode
    ? graphEdges.filter((edge) => edge.target === selectedNode.id)
      .map((edge) => graphNodes.find((node) => node.id === edge.source))
      .filter((node): node is GraphNode => Boolean(node))
    : [];

  const handleNodeClick = useCallback((_event: React.MouseEvent, node: Node<MapNodeData>) => {
    setSelectedNodeId(node.id);
  }, []);

  const retry = () => {
    if (periodState === 'error') void loadPeriods();
    else if (selectedPeriodId && studentAccount) {
      setFitRequestId((requestId) => requestId + 1);
      setGraphReloadId((id) => id + 1);
    }
  };

  return <main className="knowledge-map-page">
    <div className="knowledge-map-shell">
      <section className="knowledge-map-workspace" aria-label="Bản đồ tri thức">
        <header className="knowledge-map-heading">
          <div>
            <h1>Bản đồ tri thức{studentAccount ? ` của ${studentAccount.full_name}` : ''}</h1>
            <p>Kết nối sự kiện, theo dõi mức độ làm chủ và chọn bước học tiếp theo. Dữ liệu minh họa sau lần CAT gần nhất.</p>
          </div>
        </header>

        <section className="knowledge-map-panel" aria-label="Hành trình tri thức">
          <h2 className="knowledge-map-panel__title">Hành trình tri thức</h2>
          <div className="knowledge-map-toolbar">
            {periodState === 'ready' && periods.length > 0 && <div className="knowledge-period-tabs" role="tablist" aria-label="Chọn thời kỳ">
              {periods.map((period) => <button key={period.id} role="tab" aria-selected={selectedPeriodId === period.id}
                className={selectedPeriodId === period.id ? 'is-selected' : ''}
                onClick={() => { setFitRequestId((requestId) => requestId + 1); setSelectedPeriodId(period.id); }}>{period.start_year}–{period.end_year}</button>)}
            </div>}
          </div>
          <div className="knowledge-map-canvas" data-testid="knowledge-map-canvas">
            {periodState === 'loading' && <div className="knowledge-map-state" role="status">Đang tải thời kỳ…</div>}
            {periodState === 'error' && <div className="knowledge-map-state knowledge-map-state--error" role="alert"><p>{errorMessage}</p><button onClick={retry}>Thử lại</button></div>}
            {periodState === 'ready' && periods.length === 0 && <div className="knowledge-map-state">Chưa có thời kỳ nào.</div>}
            {periodState === 'ready' && periods.length > 0 && graphState === 'loading' && <div className="knowledge-map-state" role="status">Đang tải bản đồ tri thức…</div>}
            {periodState === 'ready' && graphState === 'error' && <div className="knowledge-map-state knowledge-map-state--error" role="alert"><p>{errorMessage}</p><button onClick={retry}>Thử lại</button></div>}
            {periodState === 'ready' && graphState === 'ready' && graphNodes.length === 0 && <div className="knowledge-map-state">Thời kỳ này chưa có chủ đề.</div>}
            {periodState === 'ready' && graphState === 'ready' && graphNodes.length > 0 && <ReactFlow
              key={selectedPeriodId}
              nodeTypes={nodeTypes}
              nodes={nodes}
              edges={graphEdges}
              onNodeClick={handleNodeClick}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable
              panOnDrag
              fitView
              fitViewOptions={{ padding: 0.15 }}
              minZoom={0.1}
              maxZoom={1.25}
              proOptions={{ hideAttribution: true }}
            ><Background color="#746a5f" gap={24} size={1} /><MiniMap className="knowledge-map-minimap" position="bottom-right" pannable zoomable nodeColor="#c3423f" maskColor="rgba(255, 251, 242, .62)" /><KnowledgeMapCanvasToolbar /><KnowledgeMapViewport nodesLength={nodes.length} periodId={selectedPeriodId} fitRequestId={fitRequestId} /></ReactFlow>}
          </div>
          <p className="knowledge-map-caption"><span className="knowledge-map-caption__dot" />Kéo để di chuyển · Lăn chuột để phóng to · Mũi tên: bài tiên quyết. {currentPeriod?.name ?? 'Chọn thời kỳ để xem sơ đồ'}</p>
        </section>

      </section>

      <aside className="knowledge-insights" aria-label="Thông tin học tập">
        <section className="knowledge-insights__account">
          <div className="knowledge-insights__title"><span>Tài khoản</span></div>
          <strong className="knowledge-insights__student">{studentAccount?.full_name ?? 'Đang tải hồ sơ…'}</strong>
          <span className="knowledge-insights__role">Học sinh</span>
          {studentAccount?.organization && <p className="knowledge-insights__school">{studentAccount.organization}{studentAccount.class_name ? ` · Lớp ${studentAccount.class_name}` : ''}</p>}
          <small className="knowledge-insights__demo-note">Dữ liệu minh họa</small>
          <button className="knowledge-insights__profile-button" onClick={() => onNavigate?.('profile')}>Hồ sơ &amp; bảo mật</button>
        </section>
        <section className="knowledge-insights__event">
          <div className="knowledge-insights__title"><span>Sự kiện đã chọn</span></div>
          {selectedNode ? <>
            <h2 className="knowledge-insights__event-title">{selectedNode.title}</h2>
            {selectedProgress?.completion_percent != null && <span className={`knowledge-insights__mastery knowledge-insights__mastery--${selectedProgress.status}`}>Mức độ hoàn thành {selectedProgress.completion_percent}%</span>}
            {selectedProgress?.status === 'locked' && <span className="knowledge-insights__mastery knowledge-insights__mastery--locked">Khóa</span>}
            {(selectedTopicDetail?.event_date || selectedTopicDetail?.location) && <p className="knowledge-insights__event-meta">{[selectedTopicDetail.event_date, selectedTopicDetail.location].filter(Boolean).join(' · ')}</p>}
            {prerequisites.length > 0 && <p className="knowledge-insights__prerequisites"><strong>Tiên quyết:</strong> {prerequisites.map((topic) => {
              const progress = learningProgress.find((item) => item.topic_id === topic.id);
              return `${topic.title}${progress?.completion_percent != null ? ` ${progress.completion_percent}%` : ''}`;
            }).join(' · ')}</p>}
            {selectedTopicDetail?.summary && <p className="knowledge-insights__summary">{selectedTopicDetail.summary}</p>}
            <button className="knowledge-insights__action" onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set('topicId', selectedNode.id);
              window.history.replaceState({ ...window.history.state, topicId: selectedNode.id }, '', url);
              onNavigate?.('lessons');
            }}>Đọc bài học</button>
            <button className="knowledge-insights__secondary" onClick={() => onNavigate?.('cat')}>Kiểm tra CAT</button>
          </> : <p className="knowledge-insights__hint">Chọn một chủ đề để xem tiến độ và thông tin bài học.</p>}
        </section>
        <section className="knowledge-insights__quick">
          <div className="knowledge-insights__title"><span>Truy cập nhanh</span></div>
          <button onClick={() => onNavigate?.('map')}>Bản đồ tri thức →</button>
          <button onClick={() => onNavigate?.('lessons')} disabled={!selectedNode}>Bài học &amp; CAT →</button>
        </section>
      </aside>
    </div>
  </main>;
}
