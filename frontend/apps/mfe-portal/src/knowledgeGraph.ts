import type { TopicDetail, TopicNode, TopicEdge } from '@adaptive-history/shared-types';

export type MapTopicInput = Pick<TopicDetail, 'id' | 'code' | 'title'> & Partial<TopicDetail & TopicNode> & {learning_state?:'MASTERED'|'REVIEW'|'GAP'|'LOCKED'|'UNASSESSED'};
export type MapTopic = MapTopicInput & { x: number; y: number; year: string; mastery: number | null };
export type MapEdgeInput = Partial<TopicEdge> & { id?: string; source?: string; target?: string };

export function normalizeMapTopics(topics: MapTopicInput[]): MapTopic[] {
  return topics.map((topic, index) => {
    const x = topic.coordinate_x ?? topic.pos_x;
    const y = topic.coordinate_y ?? topic.pos_y;
    const hasPosition = Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0);
    const score = topic.mastery_score;
    return {
      ...topic,
      x: hasPosition ? x! : (index % 3) * 270 + 50,
      y: hasPosition ? y! : Math.floor(index / 3) * 180 + 50,
      historical_date: topic.historical_date ?? topic.event_date ?? undefined,
      year: (topic.historical_date ?? topic.event_date)?.split('-')[0] ?? '',
      mastery: score == null || !Number.isFinite(score) ? null : Math.round(Math.max(0, Math.min(100, score <= 1 ? score * 100 : score))),
    };
  });
}

export function normalizeMapEdges(edges: MapEdgeInput[], nodes: MapTopic[]) {
  const ids = new Set(nodes.map(node => node.id));
  return edges.flatMap((edge, index) => {
    const source = edge.source ?? edge.source_topic_id;
    const target = edge.target ?? edge.target_topic_id;
    return source && target && ids.has(source) && ids.has(target)
      ? [{ id: edge.id ?? `${source}-${target}-${index}`, source, target }]
      : [];
  });
}
