export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PARENT';
export * from './school';
export * from './notifications';
export const HISTORY_LEVELS = [
 ['RECALL','Tái hiện sự kiện','Nhận diện, trình bày sự kiện, nhân vật và mốc thời gian.'],
 ['UNDERSTAND','Giải thích bối cảnh','Lý giải bối cảnh, nguyên nhân và ý nghĩa từ tư liệu.'],
 ['APPLY','Phân tích & So sánh','Phân tích quan hệ và so sánh sự kiện dựa trên dẫn chứng.'],
 ['ADVANCED','Rút ra bài học & Liên hệ','Đánh giá, rút ra bài học và liên hệ có lập luận.'],
] as const;
export const historyLevelLabel=(code?:string|null)=>HISTORY_LEVELS.find(([key])=>key===code)?.[1]||'Chưa phân loại';
export const HISTORY_LEVEL_NOTE='Bốn nhóm là quy ước trình bày của hệ thống, không phải tên bốn mức chính thức của GDPT 2018. Cần rà soát nội dung từng câu; đổi nhãn không tự phân loại lại câu hỏi cũ.';

export interface RemoteAppProps {
  workspace?: 'STUDENT'|'SUBJECT_TEACHER'|'HOMEROOM_TEACHER'|'HEAD_OF_DEPARTMENT'|'PARENT'|'ADMIN';
  role: UserRole;
  activeTab: string;
  onNavigate?: (tab: string) => void;
  currentUser?: AuthUser | null;
  onLogout?: () => void;
}

export interface UserPermissions {
  can_manage_content?: boolean;
  can_manage_question_bank?: boolean;
  can_toggle_chatbot?: boolean;
  can_view_all_classes?: boolean;
  is_superadmin?: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  permissions?: UserPermissions;
  avatar_url?: string;
  is_active: boolean;
  is_verified?: boolean;
  status?: 'ACTIVE' | 'LOCKED' | 'INACTIVE';
  created_at?: string;
}

export type User = AuthUser;

export interface DemoAccount extends AuthUser {
  organization: string;
  class_name?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: AuthUser;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: AuthUser;
}

export type MasteryColor = 'GREEN' | 'YELLOW' | 'RED' | 'GRAY';

export interface HistoricalPeriod {
  id: string;
  name: string;
  slug?: string;
  start_year: number;
  end_year: number;
  description?: string | null;
  order_index: number;
}

export type Period = HistoricalPeriod;

export interface PrerequisiteItem {
  id: string;
  code: string;
  title: string;
  relation_type: string;
}

export interface TopicDetail {
  id: string;
  period_id?: string;
  code: string;
  title: string;
  summary: string;
  content_markdown?: string | null;
  historical_date?: string | null;
  event_date?: string | null;
  location?: string | null;
  importance_weight?: number;
  pos_x?: number;
  pos_y?: number;
  coordinate_x?: number;
  coordinate_y?: number;
  prerequisites?: PrerequisiteItem[];
  questions_count?: number;
}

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

export type TopicLearningStatus = 'mastered' | 'review' | 'reinforce' | 'locked' | 'unassessed';

export interface TopicLearningProgress {
  student_id: string;
  topic_id: string;
  completion_percent: number | null;
  status: TopicLearningStatus;
}

export type RelationType = 'PREREQUISITE' | 'CAUSES' | 'LEADS_TO';

export interface GraphNode {
  id: string;
  code: string;
  title: string;
  period_id?: string;
  coordinate_x: number;
  coordinate_y: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation_type: RelationType;
  min_mastery_required?: number;
  description?: string | null;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ApiError extends Error {
  status: 403 | 404 | 409 | 422;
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
  created_at?: string;
  updated_at?: string;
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
  created_at?: string;
  updated_at?: string;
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
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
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

export interface TopicGraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface TopicRelation {
  id: string;
  source: string;
  target: string;
  relation_type: RelationType;
}

export interface TopicRelationCreatePayload {
  source_topic_id: string;
  target_topic_id: string;
  relation_type?: RelationType;
}

export interface TopicRelationUpdatePayload {
  source_topic_id?: string;
  target_topic_id?: string;
}

export interface TopicPositionUpdatePayload {
  coordinate_x: number;
  coordinate_y: number;
}

export * from './apiClient';
export * from './cat';
