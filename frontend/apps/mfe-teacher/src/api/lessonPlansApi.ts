/**
 * Adaptive History LMS - Lesson Plans API Client
 * Interface chuẩn cho module Giáo viên — Quản lý giáo án (/api/v1/teacher/lesson-plans)
 */
import { apiFetch } from '@adaptive-history/shared-types';

export interface LessonPlanActivity {
  id: string; // 1-64 chars, pattern: ^[a-zA-Z0-9_-]+$
  title: string; // 1-200 chars
  duration_minutes: number; // 1-600
  teacher_activity?: string; // max 20000
  student_activity?: string; // max 20000
  assessment?: string; // max 10000
}

export interface LessonPlanContent {
  schema_version: 1;
  preparation: string; // max 20000
  activities: LessonPlanActivity[]; // max 100 activities
  conclusion: string; // max 20000
}

export interface LessonPlanSnapshot {
  title: string;
  lesson_id: string;
  objectives: string[]; // 1-50 items, each 1-2000 chars
  duration_minutes: number; // 1-600
  content: LessonPlanContent;
}

export interface LessonPlanCreate {
  classroom_id: string; // UUID
  lesson_id: string; // UUID
  title: string; // 1-200 chars
  objectives: string[]; // 1-50 items
  duration_minutes: number; // 1-600
  content?: LessonPlanContent;
}

export interface LessonPlanUpdate {
  revision: number; // Current revision required for optimistic locking
  title?: string;
  lesson_id?: string;
  objectives?: string[];
  duration_minutes?: number;
  content?: LessonPlanContent;
  note?: string; // max 500 chars
}

export interface LessonPlanRestore {
  revision: number; // Current revision required
  note?: string; // max 500 chars
}

export interface LessonPlanSummary {
  id: string;
  owner_id: string;
  classroom_id: string;
  lesson_id: string;
  title: string;
  objectives: string[];
  duration_minutes: number;
  status: 'DRAFT';
  revision: number;
  created_at: string;
  updated_at: string;
}

export interface LessonPlanResponse extends LessonPlanSummary {
  content: LessonPlanContent;
}

export interface LessonPlanList {
  items: LessonPlanSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface LessonPlanVersionSummary {
  id: string;
  plan_id: string;
  version: number;
  action: 'CREATED' | 'UPDATED' | 'RESTORED';
  note: string;
  restored_from_version: number | null;
  created_by: string;
  created_at: string;
}

export interface LessonPlanVersionResponse extends LessonPlanVersionSummary {
  snapshot: LessonPlanSnapshot;
}

export interface LessonPlanVersionList {
  items: LessonPlanVersionSummary[];
  total: number;
  limit: number;
  offset: number;
}

const BASE_PREFIX = '/api/v1/teacher/lesson-plans';

export const lessonPlansApi = {
  /**
   * Danh sách giáo án của giáo viên
   */
  async list(params?: {
    classroom_id?: string;
    lesson_id?: string;
    limit?: number;
    offset?: number;
    q?: string;
  }): Promise<LessonPlanList> {
    const q = new URLSearchParams();
    if (params?.q) q.set('q', params.q);
    if (params?.classroom_id) q.set('classroom_id', params.classroom_id);
    if (params?.lesson_id) q.set('lesson_id', params.lesson_id);
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset !== undefined) q.set('offset', String(params.offset));
    const qs = q.toString();
    return apiFetch<LessonPlanList>(`${BASE_PREFIX}${qs ? `?${qs}` : ''}`);
  },

  /**
   * Xem chi tiết giáo án (kèm toàn bộ content & hoạt động)
   */
  async get(id: string): Promise<LessonPlanResponse> {
    return apiFetch<LessonPlanResponse>(`${BASE_PREFIX}/${encodeURIComponent(id)}`);
  },

  /**
   * Tạo giáo án mới (sinh revision = 1)
   */
  async create(payload: LessonPlanCreate): Promise<LessonPlanResponse> {
    return apiFetch<LessonPlanResponse>(BASE_PREFIX, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Cập nhật giáo án / lưu bản nháp (tự động tăng revision)
   */
  async update(id: string, payload: LessonPlanUpdate): Promise<LessonPlanResponse> {
    return apiFetch<LessonPlanResponse>(`${BASE_PREFIX}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Xem lịch sử phiên bản của giáo án
   */
  async listVersions(
    id: string,
    params?: { limit?: number; offset?: number }
  ): Promise<LessonPlanVersionList> {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset !== undefined) q.set('offset', String(params.offset));
    const qs = q.toString();
    return apiFetch<LessonPlanVersionList>(
      `${BASE_PREFIX}/${encodeURIComponent(id)}/versions${qs ? `?${qs}` : ''}`
    );
  },

  /**
   * Xem chi tiết một phiên bản lịch sử
   */
  async getVersion(id: string, version: number): Promise<LessonPlanVersionResponse> {
    return apiFetch<LessonPlanVersionResponse>(
      `${BASE_PREFIX}/${encodeURIComponent(id)}/versions/${version}`
    );
  },

  /**
   * Khôi phục giáo án về phiên bản trước
   */
  async restoreVersion(
    id: string,
    version: number,
    payload: LessonPlanRestore
  ): Promise<LessonPlanResponse> {
    return apiFetch<LessonPlanResponse>(
      `${BASE_PREFIX}/${encodeURIComponent(id)}/versions/${version}/restore`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
};
