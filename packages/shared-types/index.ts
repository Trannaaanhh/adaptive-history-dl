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

// ============================================================================
// MODULE 2: CURRICULUM HIERARCHY (Topic -> Chapter -> Lesson)
// ============================================================================

export interface Topic {
  id: string;
  code: string;
  title: string;
  summary: string | null;
  description: string | null;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface TopicCreatePayload {
  code: string;
  title: string;
  summary?: string | null;
  description?: string | null;
  order_index?: number;
}

export interface TopicUpdatePayload {
  code?: string;
  title?: string;
  summary?: string | null;
  description?: string | null;
  order_index?: number;
}

export interface Chapter {
  id: string;
  topic_id: string;
  code: string;
  title: string;
  summary: string | null;
  description: string | null;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface ChapterCreatePayload {
  topic_id: string;
  code: string;
  title: string;
  summary?: string | null;
  description?: string | null;
  order_index?: number;
}

export interface ChapterUpdatePayload {
  topic_id?: string;
  code?: string;
  title?: string;
  summary?: string | null;
  description?: string | null;
  order_index?: number;
}

export interface Lesson {
  id: string;
  chapter_id: string;
  code: string;
  title: string;
  summary: string;
  content_markdown?: string | null;
  event_date: string | null;
  location: string | null;
  coordinate_x: number;
  coordinate_y: number;
  order_index: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LessonDetail extends Lesson {
  content_markdown: string | null;
}

export interface LessonCreatePayload {
  chapter_id: string;
  code: string;
  title: string;
  summary: string;
  content_markdown?: string | null;
  event_date?: string | null;
  location?: string | null;
  coordinate_x?: number;
  coordinate_y?: number;
  order_index?: number;
}

export interface LessonUpdatePayload {
  chapter_id?: string;
  code?: string;
  title?: string;
  summary?: string;
  content_markdown?: string | null;
  event_date?: string | null;
  location?: string | null;
  coordinate_x?: number;
  coordinate_y?: number;
  order_index?: number;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

// ============================================================================
// MODULE 2: KNOWLEDGE GRAPH & TOPIC RELATIONS
// ============================================================================

export interface GraphNode {
  id: string;
  code: string;
  title: string;
  coordinate_x: number;
  coordinate_y: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation_type: 'PREREQUISITE';
}

export interface TopicGraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface TopicRelation {
  id: string;
  source: string;
  target: string;
  relation_type: 'PREREQUISITE';
}

export interface TopicRelationCreatePayload {
  source_topic_id: string;
  target_topic_id: string;
  relation_type?: 'PREREQUISITE';
}

export interface TopicRelationUpdatePayload {
  source_topic_id?: string;
  target_topic_id?: string;
}

export interface TopicPositionUpdatePayload {
  coordinate_x: number;
  coordinate_y: number;
}
