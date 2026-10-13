import type {
  AuthTokenResponse,
  Chapter,
  ChapterCreatePayload,
  ChapterUpdatePayload,
  GraphNode,
  Lesson,
  LessonCreatePayload,
  LessonDetail,
  LessonUpdatePayload,
  Topic,
  TopicCreatePayload,
  TopicGraphResponse,
  TopicPositionUpdatePayload,
  TopicRelation,
  TopicRelationCreatePayload,
  TopicRelationUpdatePayload,
  TopicUpdatePayload,
} from '@adaptive-history/shared-types';
import { apiRequest } from './httpClient';

export const authApi = {
  login(credentials: { username: string; password: string }): Promise<AuthTokenResponse> {
    return apiRequest<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
};

export const topicApi = {
  list(): Promise<Topic[]> {
    return apiRequest<Topic[]>('/topics', { method: 'GET' });
  },

  get(id: string): Promise<Topic> {
    return apiRequest<Topic>(`/topics/${encodeURIComponent(id)}`, { method: 'GET' });
  },

  create(payload: TopicCreatePayload): Promise<Topic> {
    return apiRequest<Topic>('/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: TopicUpdatePayload): Promise<Topic> {
    return apiRequest<Topic>(`/topics/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/topics/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  updatePosition(id: string, payload: TopicPositionUpdatePayload): Promise<GraphNode> {
    return apiRequest<GraphNode>(`/topics/${encodeURIComponent(id)}/position`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export const graphApi = {
  getGraph(): Promise<TopicGraphResponse> {
    return apiRequest<TopicGraphResponse>('/topics/graph', { method: 'GET' });
  },
};

export const relationApi = {
  list(): Promise<TopicRelation[]> {
    return apiRequest<TopicRelation[]>('/topics/relations', { method: 'GET' });
  },

  create(payload: TopicRelationCreatePayload): Promise<TopicRelation> {
    return apiRequest<TopicRelation>('/topics/relations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: TopicRelationUpdatePayload): Promise<TopicRelation> {
    return apiRequest<TopicRelation>(`/topics/relations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/topics/relations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const chapterApi = {
  list(params?: { topicId?: string }): Promise<Chapter[]> {
    const query = params?.topicId
      ? `?topic_id=${encodeURIComponent(params.topicId)}`
      : '';
    return apiRequest<Chapter[]>(`/chapters${query}`, { method: 'GET' });
  },

  get(id: string): Promise<Chapter> {
    return apiRequest<Chapter>(`/chapters/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  },

  create(payload: ChapterCreatePayload): Promise<Chapter> {
    return apiRequest<Chapter>('/chapters', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: ChapterUpdatePayload): Promise<Chapter> {
    return apiRequest<Chapter>(`/chapters/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/chapters/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const lessonApi = {
  list(params?: { chapterId?: string }): Promise<Lesson[]> {
    const query = params?.chapterId
      ? `?chapter_id=${encodeURIComponent(params.chapterId)}`
      : '';
    return apiRequest<Lesson[]>(`/lessons${query}`, { method: 'GET' });
  },

  get(id: string): Promise<LessonDetail> {
    return apiRequest<LessonDetail>(`/lessons/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  },

  create(payload: LessonCreatePayload): Promise<LessonDetail> {
    return apiRequest<LessonDetail>('/lessons', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: LessonUpdatePayload): Promise<LessonDetail> {
    return apiRequest<LessonDetail>(`/lessons/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/lessons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
