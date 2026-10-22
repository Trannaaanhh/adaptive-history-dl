export type PeriodDto = {
  id: string;
  name: string;
  slug: string;
  start_year: number;
  end_year: number;
  description: string | null;
  order_index: number;
};

export type TopicDto = {
  id: string;
  period_id: string;
  code: string;
  title: string;
  summary: string;
  content_markdown?: string | null;
  event_date: string | null;
  location: string | null;
  coordinate_x: number;
  coordinate_y: number;
  created_by?: string | null;
};

export type GraphNodeDto = Pick<TopicDto, 'id' | 'code' | 'title' | 'period_id' | 'coordinate_x' | 'coordinate_y'>;
export type GraphEdgeDto = {
  id: string;
  source: string;
  target: string;
  relation_type: 'PREREQUISITE' | 'CAUSAL' | 'CHRONOLOGICAL';
  min_mastery_required: number;
  description: string | null;
};
export type GraphDto = { nodes: GraphNodeDto[]; edges: GraphEdgeDto[] };
export type RelationDto = {
  id: string;
  source_topic_id: string;
  target_topic_id: string;
  relation_type: GraphEdgeDto['relation_type'];
  min_mastery_required: number;
  description: string | null;
};

const viteMeta = import.meta as ImportMeta & { env?: Record<string, string | undefined> };
const apiBase = (viteMeta.env?.VITE_CORE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

function bearerToken() {
  return localStorage.getItem('ah_access_token')
    || localStorage.getItem('access_token')
    || localStorage.getItem('adaptive-history-access-token')
    || localStorage.getItem('token');
}

export async function contentGraphRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = bearerToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${apiBase}/api/v1${path}`, { ...init, headers });
  } catch {
    throw new Error('Không kết nối được Core API. Hãy kiểm tra dịch vụ tại localhost:8000.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null;
    if (response.status === 401) throw new Error('API yêu cầu phiên đăng nhập hợp lệ.');
    if (response.status === 403) throw new Error('Tài khoản hiện tại không có quyền thực hiện thao tác này.');
    throw new Error(body?.detail || `Core API trả về lỗi ${response.status}.`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const contentGraphApi = {
  graph: () => contentGraphRequest<GraphDto>('/topics/graph'),
  periods: () => contentGraphRequest<PeriodDto[]>('/topics/periods'),
  topics: (periodId?: string) => contentGraphRequest<TopicDto[]>(`/topics${periodId ? `?period_id=${encodeURIComponent(periodId)}` : ''}`),
  topic: (id: string) => contentGraphRequest<TopicDto>(`/topics/${encodeURIComponent(id)}`),
  createTopic: (body: Omit<TopicDto, 'id' | 'created_by'>) => contentGraphRequest<TopicDto>('/topics', { method: 'POST', body: JSON.stringify(body) }),
  updateTopic: (id: string, body: Omit<TopicDto, 'id' | 'created_by'>) => contentGraphRequest<TopicDto>(`/topics/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTopic: (id: string) => contentGraphRequest<void>(`/topics/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  relations: () => contentGraphRequest<RelationDto[]>('/topics/relations'),
  createRelation: (body: Omit<RelationDto, 'id'>) => contentGraphRequest<RelationDto>('/topics/relations', { method: 'POST', body: JSON.stringify(body) }),
  updateRelation: (id: string, body: Omit<RelationDto, 'id'>) => contentGraphRequest<RelationDto>('/topics/relations/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(body) }),
  deleteRelation: (id: string) => contentGraphRequest<void>(`/topics/relations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createPeriod: (body: Omit<PeriodDto, 'id'>) => contentGraphRequest<PeriodDto>('/topics/periods', { method: 'POST', body: JSON.stringify(body) }),
  updatePeriod: (id: string, body: Omit<PeriodDto, 'id'>) => contentGraphRequest<PeriodDto>(`/topics/periods/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deletePeriod: (id: string) => contentGraphRequest<void>(`/topics/periods/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
