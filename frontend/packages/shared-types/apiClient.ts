import type { CATConfig, CATSessionState, CATSubmitResponse, CATResult } from './cat';

/**
 * Adaptive History LMS - Shared Unified API Client (Pure Live Flow)
 * Dùng chung cho tất cả Micro-frontends (shell, mfe-portal, mfe-teacher, mfe-admin).
 */

export const API_BASE_URL = 
  (typeof window !== 'undefined' && (window as any).__CORE_API_URL__) ||
  (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process?.env?.VITE_CORE_API_URL) ||
  'http://localhost:8000';


const ACCESS_TOKEN_KEY = 'ah_access_token';
const REFRESH_TOKEN_KEY = 'ah_refresh_token';
const USER_KEY = 'ah_user';

export const tokenStorage = {
  getAccessToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },
  getRefreshToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },
  getUser: <T = any>(): T | null => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  saveSession: (tokens: { access_token: string; refresh_token: string; user: any }) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
    localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
  },
  clearSession: () => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
};

/**
 * Universal Fetch wrapper thuần túy, tự động đính kèm Token và xử lý lỗi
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

  if (!response.ok) {
    let errorDetail = 'Lỗi kết nối máy chủ';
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
// CÁC HÀM GỌI API RÚT GỌN (DÙNG DỮ LIỆU THẬT TỪ DB)
// ==============================================================================

export const api = {
  // Topics & Graph
  getPeriods: () => apiFetch<any[]>('/api/v1/topics/periods'),
  getGraph: (periodId?: string, studentId?: string) => {
    const qs = new URLSearchParams();
    if (periodId) qs.set('period_id', periodId);
    if (studentId) qs.set('student_id', studentId);
    const qStr = qs.toString();
    return apiFetch<any>(`/api/v1/topics/graph${qStr ? `?${qStr}` : ''}`);
  },
  getTopicDetail: (topicId: string) => apiFetch<any>(`/api/v1/topics/${topicId}`),

  // CAT Engine
  startCat: (topicId?: string, studentId?: string, config: Partial<CATConfig> = {}, requestId?: string) => {
    return apiFetch<CATSessionState>(`/api/v1/cat/start${studentId ? `?student_id=${encodeURIComponent(studentId)}` : ''}`, {
      method: 'POST',
      body: JSON.stringify({ ...config, topic_id: topicId || null, request_id: requestId })
    });
  },
  submitCat: (sessionId: string, questionId: string, optionId: string, seconds: number = 30, submissionId?: string) => {
    return apiFetch<CATSubmitResponse>('/api/v1/cat/submit', {
      method: 'POST',
      body: JSON.stringify({
        session_id: sessionId,
        question_id: questionId,
        selected_option_id: optionId,
        response_time_seconds: seconds,
        submission_id: submissionId
      })
    });
  },

  finishCat: (sessionId: string) => apiFetch<CATResult>('/api/v1/cat/finish', {
    method: 'POST', body: JSON.stringify({ session_id: sessionId })
  }),
  getCatSession: (id: string) => apiFetch<CATSessionState>(`/api/v1/cat/sessions/${encodeURIComponent(id)}`),
  getActiveCat: (topicId?: string) => apiFetch<CATSessionState | null>(`/api/v1/cat/sessions/active${topicId ? `?topic_id=${encodeURIComponent(topicId)}` : ''}`),
  getLatestCat: () => apiFetch<CATSessionState | null>('/api/v1/cat/sessions/latest'),
  getCatResult: (id: string) => apiFetch<CATResult>(`/api/v1/cat/sessions/${encodeURIComponent(id)}/result`),

  // Artifacts & Scanner
  getArtifacts: () => apiFetch<any[]>('/api/v1/artifacts'),
  scanArtifact: (queryText?: string) => apiFetch<any>('/api/v1/artifacts/scan', {
    method: 'POST',
    body: JSON.stringify({ query_text: queryText || '' })
  }),

  // Personas & Chat
  getPersonas: () => apiFetch<any[]>('/api/v1/personas'),
  chatPersona: (personaName: string, message: string) => apiFetch<any>('/api/v1/personas/chat', {
    method: 'POST',
    body: JSON.stringify({ persona_name: personaName, message })
  }),

  // Student Features (Notebook & Review 3 min)
  getStudentNotes: () => apiFetch<any[]>('/api/v1/student/notes'),
  saveStudentNote: (title: string, content: string) => apiFetch<any>('/api/v1/student/notes', {
    method: 'POST',
    body: JSON.stringify({ title, content })
  }),
  deleteStudentNote: (id: string) => apiFetch<any>(`/api/v1/student/notes/${id}`, { method: 'DELETE' }),
  getReviewPack: () => apiFetch<any>('/api/v1/student/review-pack'),

  // Teacher Class Overview & Question Bank
  getTeacherOverview: () => apiFetch<any>('/api/v1/teacher/overview'),
  getTeacherAssignments: () => apiFetch<any[]>('/api/v1/teacher/assignments'),
  createAssignment: (title: string, description: string) => apiFetch<any>('/api/v1/teacher/assignments', {
    method: 'POST',
    body: JSON.stringify({ title, description })
  }),
  getQuestions: (search?: string, difficulty?: string) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (difficulty) qs.set('difficulty', difficulty);
    const qStr = qs.toString();
    return apiFetch<any[]>(`/api/v1/questions${qStr ? `?${qStr}` : ''}`);
  },
  deleteQuestion: (id: string) => apiFetch<any>(`/api/v1/questions/${id}`, { method: 'DELETE' }),

  // Admin Features (RBAC, Audit Logs, Guardrails, System Stats)
  getAdminUsers: (search?: string, role?: string) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (role && role !== 'ALL') qs.set('role', role);
    const qStr = qs.toString();
    return apiFetch<any[]>(`/api/v1/admin/users${qStr ? `?${qStr}` : ''}`);
  },
  getAuditLogs: () => apiFetch<any[]>('/api/v1/admin/audit-logs'),
  getGuardrails: () => apiFetch<any[]>('/api/v1/admin/guardrails'),
  getSystemStats: () => apiFetch<any>('/api/v1/admin/system-stats')
};
