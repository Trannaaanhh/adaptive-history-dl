/**
 * Adaptive History LMS - Unified API Client (Pure Live Flow)
 * Kết nối trực tiếp 100% tới Backend FastAPI Core Service (:8000).
 */
import type { AuthTokens, AuthUser, HistoricalPeriod, KnowledgeGraphData, TopicDetail } from '@adaptive-history/shared-types';

export const API_BASE_URL = (typeof window!=='undefined' && (window as any).__CORE_API_URL__) || import.meta.env.VITE_CORE_API_URL || 'http://localhost:8000';

const ACCESS_TOKEN_KEY = 'ah_access_token';
const REFRESH_TOKEN_KEY = 'ah_refresh_token';
const USER_KEY = 'ah_user';

export const tokenStorage = {
  getAccessToken: (): string | null => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  getUser: (): AuthUser | null => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  saveSession: (tokens: AuthTokens) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('adaptive_history_access_token', tokens.access_token);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
    localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
  },
  clearSession: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem('access_token');
    localStorage.removeItem('adaptive_history_access_token');
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
};

let isRefreshing = false;
let refreshSubscribers: ((token: string|null) => void)[] = [];

function subscribeTokenRefresh(cb: (token: string|null) => void) {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string|null) {
  refreshSubscribers.forEach(cb => cb(token));
  refreshSubscribers = [];
}

/**
 * Universal Fetch wrapper có interceptor JWT và Refresh Token Rotation
 */
export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const workspace=localStorage.getItem('ah_workspace:'+tokenStorage.getUser()?.id);
  if(workspace&&!headers.has('X-Active-Role'))headers.set('X-Active-Role',workspace);
  const token = tokenStorage.getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (err: any) {
    throw new Error('Không kết nối được dịch vụ. Hãy kiểm tra mạng và thử lại.');
  }

  // Bắt lỗi 401 Unauthorized để refresh token
  if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
    const refreshToken = tokenStorage.getRefreshToken();
    if (refreshToken) {
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshRes = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: refreshToken })
          });
          if (refreshRes.ok) {
            const newTokens: AuthTokens = await refreshRes.json();
            tokenStorage.saveSession(newTokens);
            isRefreshing = false;
            onRefreshed(newTokens.access_token);
            // Thử lại request ban đầu với token mới
            headers.set('Authorization', `Bearer ${newTokens.access_token}`);
            return apiFetch<T>(endpoint, { ...options, headers });
          } else {
            tokenStorage.clearSession();
            isRefreshing = false;
            onRefreshed(null);
          }
        } catch {
          tokenStorage.clearSession();
          isRefreshing = false;
          onRefreshed(null);
        }
      } else {
        // Đang refresh, chờ kết quả
        return new Promise<T>((resolve,reject) => {
          subscribeTokenRefresh(async (newToken) => {
            if(!newToken){reject(new Error("Phiên đăng nhập đã thay đổi. Hãy đăng nhập lại."));return;}
            headers.set('Authorization', `Bearer ${newToken}`);
            resolve(apiFetch<T>(endpoint, { ...options, headers }));
          });
        });
      }
    }
  }

  if (!response.ok) {
    let errorDetail = 'Lỗi không xác định';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || JSON.stringify(errJson);
    } catch {
      errorDetail = response.statusText || `Lỗi HTTP ${response.status}`;
    }
    throw new Error(errorDetail);
  }

  return response.json() as Promise<T>;
}

// ==============================================================================
// AUTH APIS
// ==============================================================================

export const authApi = {
  register: (data: { username: string; email: string; password: string; full_name: string; requested_role?: "STUDENT"|"TEACHER"|"PARENT"; school_name?: string; introduction?: string }) =>
    apiFetch<{ success: boolean; message: string; email: string; expires_in_minutes: number }>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  verifyEmail: (data: { email: string; otp_code: string }) =>
    apiFetch<AuthTokens>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  resendOtp: (email: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/v1/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email })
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
