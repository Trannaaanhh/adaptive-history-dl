import type {AuthTokens,AuthUser,HistoricalPeriod,KnowledgeGraphData,TopicDetail} from '@adaptive-history/shared-types';
import {apiFetch,tokenStorage,API_BASE_URL} from '@adaptive-history/shared-types';
export {apiFetch,tokenStorage,API_BASE_URL};
// ==============================================================================
// AUTH APIS
// ==============================================================================

export const authApi = {
  register: (data: { username: string; email?: string; phone_number?: string; password: string; full_name: string; requested_role?: "STUDENT"|"TEACHER"|"PARENT"; school_name?: string; introduction?: string }) =>
    apiFetch<{ success: boolean; message: string; email: string; expires_in_minutes: number }>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  verifyEmail: (data: { email?: string; identifier?: string; otp_code: string }) =>
    apiFetch<AuthTokens>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  resendOtp: (email: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/v1/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier: email })
    }),

  login: (credentials: { username: string; password: string }) =>
    apiFetch<AuthTokens>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    }),

  getMe: () => apiFetch<AuthUser>('/api/v1/auth/me'),

  logout: async () => {
    try {
      await apiFetch<{ success: boolean }>('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      tokenStorage.clearSession();
    }
  }
};

// ==============================================================================
// TOPICS & KNOWLEDGE GRAPH APIS
// ==============================================================================

export const topicsApi = {
  getPeriods: () => apiFetch<HistoricalPeriod[]>('/api/v1/topics/periods'),

  getGraph: (periodId?: string, studentId?: string) => {
    const params = new URLSearchParams();
    if (periodId) params.set('period_id', periodId);
    if (studentId) params.set('student_id', studentId);
    const qs = params.toString();
    return apiFetch<KnowledgeGraphData>(`/api/v1/topics/graph${qs ? `?${qs}` : ''}`);
  },

  getTopicDetail: (topicId: string) =>
    apiFetch<TopicDetail>(`/api/v1/topics/${topicId}`)
};

// ==============================================================================
// ADMIN APIS
// ==============================================================================

export const adminApi = {
  getUsers: (params?: { search?: string; role?: string; user_status?: string; skip?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.role) qs.set('role', params.role);
    if (params?.user_status) qs.set('user_status', params.user_status);
    if (params?.skip !== undefined) qs.set('skip', String(params.skip));
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    const str = qs.toString();
    return apiFetch<AuthUser[]>(`/api/v1/admin/users${str ? `?${str}` : ''}`);
  },

  updateUserRole: (userId: string, data: { role: string; permissions?: Record<string, any>; status?: string }) =>
    apiFetch<AuthUser>(`/api/v1/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  toggleUserStatus: (userId: string) =>
    apiFetch<AuthUser>(`/api/v1/admin/users/${userId}/toggle-status`, {
      method: 'POST'
    })
};
