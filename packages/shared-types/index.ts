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

export interface RoleAccount extends User {
  status: string;
  created_at: string;
}

export type ApiClient = <T>(path: string, init?: RequestInit, authenticated?: boolean) => Promise<T>;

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
