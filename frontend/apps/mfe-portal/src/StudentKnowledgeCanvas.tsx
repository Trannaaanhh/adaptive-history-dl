import { useEffect,useMemo,useRef,useState } from 'react';
import {
  ReactFlow, Background, Controls, ControlButton, useReactFlow, useViewport, Handle, Position, MarkerType, useNodesState,
  type Node, type NodeProps,type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { normalizeMapEdges, type MapEdgeInput, type MapTopic } from './knowledgeGraph';

type TopicFlowNode = Node<{ topic: MapTopic; active: boolean }, 'topic'>;

function TextGraphControls(){
  const {zoomIn,zoomOut,fitView,viewportInitialized}=useReactFlow();
  const {zoom}=useViewport();
  const style={width:'auto',minWidth:96,height:'auto',minHeight:36};
  return <Controls showInteractive={false} showZoom={false} showFitView={false}>
    <ControlButton aria-label="Phóng to" title="Phóng to" disabled={!viewportInitialized||zoom>=2.5} style={style} onClick={()=>void zoomIn()}>Phóng to</ControlButton>
    <ControlButton aria-label="Thu nhỏ" title="Thu nhỏ" disabled={!viewportInitialized||zoom<=.2} style={style} onClick={()=>void zoomOut()}>Thu nhỏ</ControlButton>
    <ControlButton aria-label="Vừa khung bản đồ" title="Vừa khung bản đồ" disabled={!viewportInitialized} style={style} onClick={()=>void fitView()}>Vừa khung</ControlButton>
  </Controls>;
}

function TopicCard({ data }: NodeProps<TopicFlowNode>) {
  const { topic, active } = data;
  const status = topic.learning_state === 'LOCKED' ? 'locked' : topic.mastery == null ? 'unassessed'
    : topic.mastery >= 80 ? 'mastered' : topic.mastery >= 60 ? 'review' : 'reinforce';
  return (
    <div className={`knowledge-flow-node knowledge-flow-node--${status}${active ? ' selected' : ''}`}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <strong className="knowledge-flow-node__title">{topic.title}</strong>
      <span className="knowledge-flow-node__year">{topic.year}</span>
      <b className="knowledge-flow-node__completion">{topic.mastery == null ? 'Chưa đánh giá' : `${topic.mastery}%`}</b>
      {topic.learning_state==='LOCKED'&&<small>Bị khóa: cần hoàn thành tiên quyết</small>}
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
  const container=useRef<HTMLDivElement>(null);
  const [flow,setFlow]=useState<ReactFlowInstance<TopicFlowNode>|null>(null);
  useEffect(()=>{
    if(!container.current||!flow)return;
    let timer:ReturnType<typeof setTimeout>;
    const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{void flow.fitView({padding:.18,duration:0});},80);});
    observer.observe(container.current);
    return()=>{observer.disconnect();clearTimeout(timer);};
  },[flow]);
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
    <div ref={container} className="knowledge-map-canvas" aria-label="Bản đồ tri thức tương tác">
      <ReactFlow
        nodes={displayedNodes}
        onInit={setFlow}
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
        <TextGraphControls/>
      </ReactFlow>
    </div>
  );
}
