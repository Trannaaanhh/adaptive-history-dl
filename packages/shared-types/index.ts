export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface RemoteAppProps {
  role: UserRole;
  activeTab: string;
  onNavigate?: (tab: string) => void;
}

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
  is_active: boolean;
}

export interface DemoAccount extends User {
  organization: string;
  class_name?: string;
}

export type TopicLearningStatus = 'mastered' | 'review' | 'reinforce' | 'locked';

export interface TopicLearningProgress {
  student_id: string;
  topic_id: string;
  completion_percent: number | null;
  status: TopicLearningStatus;
}

// Module 2: Content & Knowledge Graph API types (snake_case matches the API).
export type RelationType = 'PREREQUISITE';

export interface Period {
  id: string;
  name: string;
  slug: string;
  start_year: number;
  end_year: number;
  description: string | null;
  order_index: number;
}

export interface GraphNode {
  id: string;
  code: string;
  title: string;
  period_id: string;
  coordinate_x: number;
  coordinate_y: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation_type: RelationType;
  min_mastery_required: number;
  description: string | null;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface TopicDetail extends GraphNode {
  summary: string;
  content_markdown: string | null;
  event_date: string | null;
  location: string | null;
}

export interface ApiError extends Error {
  status: 403 | 404 | 409 | 422;
}

// Existing application types remain available for the other modules.
export type MasteryColor = 'GREEN' | 'YELLOW' | 'RED' | 'GRAY';

export interface TopicNode {
  id: string;
  code: string;
  title: string;
  summary?: string;
  historical_date?: string;
  pos_x: number;
  pos_y: number;
  period_id: string;
  mastery_score: number;
  color_status: MasteryColor;
}

export interface TopicEdge {
  source_topic_id: string;
  target_topic_id: string;
  relation_type: 'PREREQUISITE' | 'CAUSES' | 'LEADS_TO';
  weight: number;
}

export interface KnowledgeGraphData {
  nodes: TopicNode[];
  edges: TopicEdge[];
}

export interface QuestionOption {
  id: string;
  option_key: string;
  content: string;
}

export interface CATQuestion {
  id: string;
  content: string;
  difficulty_level: 'EASY' | 'MEDIUM' | 'HARD';
  options: QuestionOption[];
}
