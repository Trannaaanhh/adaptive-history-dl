export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface RemoteAppProps {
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
  created_at: string;
}

/** Compatibility types for the existing role screens. */
export type RoleAccount = AuthUser;
export type ApiClient = <T>(path: string, init?: RequestInit, authenticated?: boolean) => Promise<T>;

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: AuthUser;
}

export type MasteryColor = 'GREEN' | 'YELLOW' | 'RED' | 'GRAY';

export interface HistoricalPeriod {
  id: string;
  name: string;
  start_year: number;
  end_year: number;
  description?: string;
  order_index: number;
}

export interface PrerequisiteItem {
  id: string;
  code: string;
  title: string;
  relation_type: string;
}

export interface TopicDetail {
  id: string;
  period_id: string;
  code: string;
  title: string;
  summary: string;
  content_markdown?: string;
  historical_date?: string;
  importance_weight: number;
  pos_x: number;
  pos_y: number;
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

export * from './apiClient';

