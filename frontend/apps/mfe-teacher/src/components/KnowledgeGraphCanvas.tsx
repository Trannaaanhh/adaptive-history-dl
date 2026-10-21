import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  applyEdgeChanges,
  applyNodeChanges,
  useEdgesState,
  useNodesState,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import type { GraphEdge, GraphNode } from '@adaptive-history/shared-types';
import { TopicGraphNode, type TopicNodeData } from './TopicGraphNode';
import { topicApi } from '../api/curriculumApi';
import { ApiError } from '../api/httpClient';

const nodeTypes = {
  topicNode: TopicGraphNode,
};

interface KnowledgeGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  isLoading: boolean;
  error: string | null;
  selectedTopicId: string | null;
  onRefreshGraph: () => void;
  onSelectNodeTopic?: (topicId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export const KnowledgeGraphCanvas: React.FC<KnowledgeGraphCanvasProps> = ({
  nodes: rawNodes,
  edges: rawEdges,
  isLoading,
  error,
  selectedTopicId,
  onRefreshGraph,
  onSelectNodeTopic,
  onToast,
}) => {
  const reactFlowInstanceRef = useRef<ReactFlowInstance | null>(null);

  // Layout helper: if multiple nodes have (0, 0), calculate a non-overlapping fallback grid layout for presentation
  const initialLayoutNodes = useMemo(() => {
    let unpositionedIndex = 0;
    return rawNodes.map((n) => {
      let x = n.coordinate_x;
      let y = n.coordinate_y;

      if ((x === 0 && y === 0) || (x === undefined && y === undefined)) {
        const col = unpositionedIndex % 4;
        const row = Math.floor(unpositionedIndex / 4);
        x = 40 + col * 270;
        y = 50 + row * 150;
        unpositionedIndex++;
      }

      return {
        id: n.id,
        type: 'topicNode',
        position: { x, y },
        data: {
          title: n.title,
          code: n.code,
          isSelectedInUi: n.id === selectedTopicId,
        },
      } satisfies Node<TopicNodeData>;
    });
  }, [rawNodes, selectedTopicId]);

  const initialLayoutEdges = useMemo(() => {
    return rawEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      type: 'smoothstep',
      animated: false,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 22,
        height: 22,
        color: '#C3423F',
      },
      style: {
        stroke: '#C3423F',
        strokeWidth: 2.5,
      },
    } satisfies Edge));
  }, [rawEdges]);

  const [rfNodes, setRfNodes] = useNodesState(initialLayoutNodes);
  const [rfEdges, setRfEdges] = useEdgesState(initialLayoutEdges);

  // Sync internal React Flow state when rawNodes or rawEdges change
  useEffect(() => {
    setRfNodes(initialLayoutNodes);
  }, [initialLayoutNodes, setRfNodes]);

  useEffect(() => {
    setRfEdges(initialLayoutEdges);
  }, [initialLayoutEdges, setRfEdges]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setRfNodes((nds) => applyNodeChanges(changes, nds)),
    [setRfNodes]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setRfEdges((eds) => applyEdgeChanges(changes, eds)),
    [setRfEdges]
  );

  // Save coordinates on drag stop
  const onNodeDragStop = useCallback(
    async (_event: React.MouseEvent, node: Node) => {
      const roundedX = Math.round(node.position.x);
      const roundedY = Math.round(node.position.y);

      try {
        await topicApi.updatePosition(node.id, {
          coordinate_x: roundedX,
          coordinate_y: roundedY,
        });
      } catch (err) {
        if (err instanceof ApiError) {
          onToast('error', `Không thể lưu vị trí: ${err.userMessage}`);
        } else {
          onToast('error', 'Không thể lưu vị trí nút. Vui lòng thử lại.');
        }
      }
    },
    [onToast]
  );

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      onSelectNodeTopic?.(node.id);
    },
    [onSelectNodeTopic]
  );

  const handleZoomIn = () => reactFlowInstanceRef.current?.zoomIn({ duration: 250 });
  const handleZoomOut = () => reactFlowInstanceRef.current?.zoomOut({ duration: 250 });
  const handleFitView = () => reactFlowInstanceRef.current?.fitView({ duration: 350, padding: 0.2 });

  return (
    <section className="hist-section" aria-labelledby="canvas-section-heading">
      <div className="hist-section__pill">
        <h2 className="hist-section__pill-text" id="canvas-section-heading">
          CANVAS CÂY SỰ KIỆN
        </h2>
      </div>

      <div className="hist-section__card">
        {/* Canvas Toolbar matching Figma */}
        <div className="hist-canvas-toolbar">
          <div className="hist-chip-row" style={{ width: 'auto' }}>
            <span className="hist-chip hist-chip--red">
              {rawNodes.length} chủ đề
            </span>
            <span className="hist-chip hist-chip--amber">
              {rawEdges.length} quan hệ tiên quyết
            </span>
          </div>

          <div className="hist-btn-row" style={{ width: 'auto', gap: 10 }}>
            <button
              type="button"
              className="hist-btn hist-btn--outline hist-btn--sm"
              onClick={handleZoomIn}
              title="Phóng to"
            >
              +
            </button>
            <button
              type="button"
              className="hist-btn hist-btn--outline hist-btn--sm"
              onClick={handleZoomOut}
              title="Thu nhỏ"
            >
              −
            </button>
            <button
              type="button"
              className="hist-btn hist-btn--outline hist-btn--sm"
              onClick={handleFitView}
            >
              Về trung tâm
            </button>
            <button
              type="button"
              className="hist-btn hist-btn--primary hist-btn--sm"
              onClick={onRefreshGraph}
              disabled={isLoading}
            >
              {isLoading ? 'Đang tải...' : 'Làm mới đồ thị'}
            </button>
          </div>
        </div>

        {/* Canvas Container */}
        <div className="hist-canvas-wrapper" style={{ position: 'relative' }}>
          {isLoading && (
            <div className="hist-canvas-overlay" aria-busy="true">
              <div className="hist-skeleton" style={{ width: 320, height: 60 }} />
              <span style={{ fontSize: 18, color: 'var(--hist-muted)', fontWeight: 600 }}>
                Đang tải sơ đồ cây sự kiện...
              </span>
            </div>
          )}

          {!isLoading && error && (
            <div className="hist-canvas-overlay">
              <div className="hist-notice hist-notice--error" style={{ maxWidth: 440 }}>
                {error}
              </div>
              <button
                type="button"
                className="hist-btn hist-btn--primary hist-btn--sm"
                onClick={onRefreshGraph}
              >
                Thử lại
              </button>
            </div>
          )}

          {!isLoading && !error && rawNodes.length === 0 && (
            <div className="hist-canvas-overlay">
              <div className="hist-empty-state" style={{ maxWidth: 480 }}>
                <div className="hist-empty-state__title">
                  Chưa có chủ đề để hiển thị trên đồ thị.
                </div>
                <p className="hist-empty-state__desc">
                  Hãy tạo chủ đề ở phần quản lý bên trên để xuất hiện các nút sự kiện.
                </p>
              </div>
            </div>
          )}

          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStop={onNodeDragStop}
            onNodeClick={onNodeClick}
            onInit={(instance) => {
              reactFlowInstanceRef.current = instance;
              instance.fitView({ padding: 0.2 });
            }}
            fitView
            minZoom={0.2}
            maxZoom={2.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#C6BDAA" gap={24} size={1.2} />
            <Controls showInteractive={false} position="bottom-right" />
          </ReactFlow>

          <div className="hist-canvas-guide">
            Kéo để di chuyển • Mũi tên: quan hệ tiên quyết (PREREQUISITE)
          </div>
        </div>

        {!isLoading && !error && rawNodes.length > 0 && rawEdges.length === 0 && (
          <p className="hist-footnote" style={{ color: 'var(--chip-amber-text)' }}>
            Chưa có quan hệ tiên quyết nào giữa các chủ đề. Hãy tạo quan hệ ở mục bên dưới.
          </p>
        )}
      </div>
    </section>
  );
};
