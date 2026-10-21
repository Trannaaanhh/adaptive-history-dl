import { useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, { Handle, Position, MarkerType, useNodesState, type NodeProps, type ReactFlowInstance, type Connection } from 'reactflow';
import 'reactflow/dist/style.css';
import type { GraphDto, TopicDto } from '../../../mfe-portal/src/contentGraphApi';

type EventData = { title: string; date: string; active: boolean };

function EventNode({ data }: NodeProps<EventData>) {
  return <div className={`event-node${data.active ? ' is-selected' : ''}`}>
    <Handle type="target" position={Position.Left} id="in" />
    <strong>{data.title}</strong>
    <span>{data.date || 'Chưa rõ niên đại'} · Bài học</span>
    <Handle type="source" position={Position.Right} id="out" />
  </div>;
}
const nodeTypes = { event: EventNode };

export default function EventGraphCanvas({ graph, topics, selectedId, selectedEdgeId, onSelect, onSelectEdge, onConnect, onMove, children }: {
  graph: GraphDto;
  topics: TopicDto[];
  selectedId: string;
  selectedEdgeId: string;
  onSelect: (id: string) => void;
  onSelectEdge: (id: string) => void;
  onConnect: (connection: Connection) => void;
  onMove: (id: string, position: { x: number; y: number }) => void;
  children?: React.ReactNode;
}) {
  const flow = useRef<ReactFlowInstance | null>(null);
  const [zoom, setZoom] = useState(1);
  const layout = useMemo(() => graph.nodes.map((node, index) => ({
    id: node.id,
    type: 'event',
    position: node.coordinate_x || node.coordinate_y
      ? { x: node.coordinate_x, y: node.coordinate_y }
      : { x: (index % 3) * 310, y: Math.floor(index / 3) * 200 },
    data: { title: node.title, date: topics.find(topic => topic.id === node.id)?.event_date ?? '', active: false },
  })), [graph.nodes, topics]);
  const [nodes, setNodes, onNodesChange] = useNodesState<EventData>(layout);
  useEffect(() => { setNodes(layout); }, [layout, setNodes]);
  const selectedNodes = useMemo(() => nodes.map(node => ({ ...node, data: { ...node.data, active: node.id === selectedId } })), [nodes, selectedId]);
  const edges = useMemo(() => graph.edges.map(edge => ({
    ...edge,
    type: 'smoothstep',
    selected: edge.id === selectedEdgeId,
    markerEnd: { type: MarkerType.ArrowClosed, color: edge.id === selectedEdgeId ? '#c3423f' : '#8a8275' },
    style: { stroke: edge.id === selectedEdgeId ? '#c3423f' : '#8a8275', strokeWidth: 2,
      strokeDasharray: edge.relation_type === 'CAUSAL' ? '7 4' : edge.relation_type === 'CHRONOLOGICAL' ? '3 4' : undefined },
  })), [graph.edges, selectedEdgeId]);

  return <>
    <div className="event-canvas-toolbar">
      {children}
      <button type="button" className="event-button event-button--round" aria-label="Thu nhỏ" onClick={() => flow.current?.zoomOut()}>−</button>
      <output aria-label="Mức thu phóng">{Math.round(zoom * 100)}%</output>
      <button type="button" className="event-button event-button--round" aria-label="Phóng to" onClick={() => flow.current?.zoomIn()}>+</button>
      <button type="button" className="event-button" onClick={() => flow.current?.fitView({ padding: .18, duration: 250 })}>Về trung tâm</button>
    </div>
    <div className="event-canvas" aria-label="Canvas cây sự kiện">
      <ReactFlow nodes={selectedNodes} edges={edges} nodeTypes={nodeTypes}
        onNodesChange={onNodesChange} onInit={instance => { flow.current = instance; }}
        onNodeClick={(_, node) => onSelect(node.id)} onEdgeClick={(_, edge) => onSelectEdge(edge.id)}
        onNodeDragStop={(_, node) => onMove(node.id, node.position)} onConnect={onConnect}
        onMove={(_, viewport) => setZoom(viewport.zoom)}
        fitView fitViewOptions={{ padding: .18 }} minZoom={.15} maxZoom={2} deleteKeyCode={null}>
      </ReactFlow>
      {!nodes.length && <p className="event-canvas-empty">Chưa có bài học trong thời kỳ này.</p>}
      <p className="event-canvas-guide">Kéo để di chuyển · Chọn nút để sửa · Mũi tên: quan hệ giữa các bài học</p>
    </div>
  </>;
}
