import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from 'reactflow';

export interface TopicNodeData {
  title: string;
  code: string;
  isSelectedInUi?: boolean;
}

export const TopicGraphNode: React.FC<NodeProps<TopicNodeData>> = memo(({ data, selected }) => {
  const isHighlighted = selected || Boolean(data.isSelectedInUi);

  return (
    <div
      className={`hist-graph-node ${isHighlighted ? 'hist-graph-node--selected' : ''}`}
      role="region"
      aria-label={`Chủ đề: ${data.title}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="hist-node-handle hist-node-handle--top"
      />
      <Handle
        type="target"
        position={Position.Left}
        className="hist-node-handle hist-node-handle--left"
      />

      <div className="hist-graph-node__body">
        <div className="hist-graph-node__title" title={data.title}>
          {data.title}
        </div>
        <div className="hist-graph-node__meta">
          <span className="hist-graph-node__code">{data.code}</span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="hist-node-handle hist-node-handle--bottom"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="hist-node-handle hist-node-handle--right"
      />
    </div>
  );
});

TopicGraphNode.displayName = 'TopicGraphNode';
