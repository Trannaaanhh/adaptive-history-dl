import { useMemo } from 'react';
import {
  ReactFlow, Background, Controls, Handle, Position, MarkerType, useNodesState,
  type Node, type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { normalizeMapEdges, type MapEdgeInput, type MapTopic } from './knowledgeGraph';

type TopicFlowNode = Node<{ topic: MapTopic; active: boolean }, 'topic'>;

function TopicCard({ data }: NodeProps<TopicFlowNode>) {
  const { topic, active } = data;
  const status = topic.mastery == null || topic.mastery === 0 ? 'locked'
    : topic.mastery >= 80 ? 'mastered' : topic.mastery >= 60 ? 'review' : 'reinforce';
  return (
    <div className={`knowledge-flow-node knowledge-flow-node--${status}${active ? ' selected' : ''}`}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <strong className="knowledge-flow-node__title">{topic.title}</strong>
      <span className="knowledge-flow-node__year">{topic.year}</span>
      <b className="knowledge-flow-node__completion">{topic.mastery == null ? 'Chưa đánh giá' : topic.mastery === 0 ? 'Khóa' : `${topic.mastery}%`}</b>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

const nodeTypes = { topic: TopicCard };

// Mounted with each fetched graph; selection changes do not reset dragged positions.
export default function StudentKnowledgeCanvas({ topics, relations, selectedId, onSelect }: {
  topics: MapTopic[];
  relations: MapEdgeInput[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [nodes, , onNodesChange] = useNodesState<TopicFlowNode>(topics.map(topic => ({
    id: topic.id,
    type: 'topic',
    position: { x: topic.x, y: topic.y },
    data: { topic, active: topic.id === selectedId },
    style: { width: 240 },
    ariaLabel: topic.title,
  })));
  const displayedNodes = useMemo(() => nodes.map(node => ({
    ...node, data: { ...node.data, active: node.id === selectedId },
  })), [nodes, selectedId]);
  const edges = useMemo(() => normalizeMapEdges(relations, topics).map(edge => ({
    ...edge,
    type: 'smoothstep',
    markerEnd: { type: MarkerType.ArrowClosed, color: '#a83230' },
    style: { stroke: '#a83230', strokeWidth: 2 },
  })), [relations, topics]);

  return (
    <div className="knowledge-map-canvas" aria-label="Bản đồ tri thức tương tác">
      <ReactFlow
        nodes={displayedNodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, node) => onSelect(node.id)}
        onNodeDragStart={(_, node) => onSelect(node.id)}
        nodesConnectable={false}
        edgesReconnectable={false}
        deleteKeyCode={null}
        panOnDrag
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={2.5}
        ariaLabelConfig={{
          'controls.zoomIn.ariaLabel': 'Phóng to',
          'controls.zoomOut.ariaLabel': 'Thu nhỏ',
          'controls.fitView.ariaLabel': 'Vừa khung bản đồ',
        }}
      >
        <Background color="#c6bdaa" gap={24} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
