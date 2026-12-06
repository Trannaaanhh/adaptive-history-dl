import type { CATConfig, CATSessionState, CATSubmitResponse, CATResult } from './cat';

/**
 * Adaptive History LMS - Shared Unified API Client (Pure Live Flow)
 * Dùng chung cho tất cả Micro-frontends (shell, mfe-portal, mfe-teacher, mfe-admin).
 */

export const API_BASE_URL = (
  (typeof window !== 'undefined' && (window as any).__CORE_API_URL__) ||
  (import.meta as any).env?.VITE_CORE_API_URL ||
  (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process?.env?.VITE_CORE_API_URL) ||
  'http://localhost:8000'
).replace(/\/+$/, '');

export const SHELL_URL = (import.meta as any).env?.VITE_SHELL_URL ||
  (typeof window !== 'undefined' && !['3001', '3002', '3003'].includes(window.location.port)
    ? window.location.origin : 'http://localhost:3000');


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
    localStorage.removeItem('access_token');localStorage.removeItem('adaptive_history_access_token');
  }
};

/**
 * Universal Fetch wrapper thuần túy, tự động đính kèm Token và xử lý lỗi
 */
// One refresh operation across separately loaded federation bundles.
const refreshKey=Symbol.for('adaptive-history.refresh');
type SessionRuntime={promise?:Promise<string|null>};
function runtime():SessionRuntime{const host=globalThis as any;return host[refreshKey]||(host[refreshKey]={});}
function expireSession(){tokenStorage.clearSession();if(typeof window!=='undefined')window.dispatchEvent(new Event('ah-session-expired'));}
const requestErrorByStatus: Record<number, string> = {
  400: 'Yêu cầu không hợp lệ. Hãy kiểm tra thông tin đã nhập.',
  401: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy nội dung được yêu cầu.',
  405: 'Thao tác này chưa được hỗ trợ.',
  409: 'Dữ liệu đã thay đổi hoặc bị trùng. Hãy kiểm tra và thử lại.',
  413: 'Tệp tải lên vượt quá dung lượng cho phép.',
  415: 'Định dạng tệp không được hỗ trợ.',
  422: 'Thông tin chưa hợp lệ. Hãy kiểm tra các trường đã nhập.',
  429: 'Bạn đã gửi quá nhiều yêu cầu. Hãy chờ một lát rồi thử lại.',
};

const validationLabels: Record<string, string> = {
  missing: 'Thông tin bắt buộc còn thiếu.',
  int_parsing: 'Giá trị phải là số nguyên.',
  float_parsing: 'Giá trị phải là số.',
  uuid_parsing: 'Mã định danh không hợp lệ.',
  string_too_short: 'Nội dung ngắn hơn độ dài tối thiểu.',
  string_too_long: 'Nội dung vượt quá độ dài cho phép.',
  json_invalid: 'Dữ liệu gửi lên không đúng định dạng.',
};

export function apiErrorMessage(status: number, detail?: unknown): string {
  if (typeof detail === 'string' && /[À-ỹ]/u.test(detail)) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map(item => {
      if (typeof item === 'string') return /[À-ỹ]/u.test(item) ? item : undefined;
      if (typeof item?.msg === 'string' && /[À-ỹ]/u.test(item.msg)) return item.msg;
      return validationLabels[item?.type];
    });
    const unique = [...new Set(messages.filter(Boolean))];
    if (unique.length) return unique.join(' ');
  }
  return requestErrorByStatus[status] ?? (status >= 500
    ? 'Dịch vụ tạm thời gặp sự cố. Hãy thử lại sau.'
    : 'Không thực hiện được yêu cầu. Hãy thử lại.');
}

async function fetchFromCore(endpoint: string, options: RequestInit): Promise<Response> {
  try {
    return await fetch(API_BASE_URL + endpoint, options);
  } catch (error) {
    if (options.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error;
    throw new Error('Không kết nối được dịch vụ. Hãy kiểm tra mạng và thử lại.');
  }
}

export async function authorizedFetch(endpoint:string,options:RequestInit={}):Promise<Response>{
 const headers=new Headers(options.headers);const workspace=localStorage.getItem('ah_workspace:'+tokenStorage.getUser()?.id);if(workspace&&!headers.has('X-Active-Role'))headers.set('X-Active-Role',workspace);const original=tokenStorage.getAccessToken();if(original&&!headers.has('Authorization'))headers.set('Authorization','Bearer '+original);
 let response=await fetchFromCore(endpoint,{...options,headers});
 if(response.status!==401||!original||headers.get('Authorization')!=='Bearer '+original||endpoint.startsWith('/api/v1/auth/')&&endpoint!=='/api/v1/auth/me')return response;
 let next=tokenStorage.getAccessToken();
 if(next===original){
  const state=runtime();if(!state.promise){const refresh=tokenStorage.getRefreshToken();
   if(!refresh){expireSession();return response;}
   state.promise=(async()=>{const r=await fetchFromCore('/api/v1/auth/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refresh})});
    if(!r.ok){if([401,403].includes(r.status)&&tokenStorage.getRefreshToken()===refresh)expireSession();if(r.status>=500)throw Error('Dịch vụ gia hạn phiên tạm thời không sẵn sàng. Hãy thử lại.');return null;}
    const tokens=await r.json();if(tokenStorage.getRefreshToken()!==refresh)return tokenStorage.getAccessToken();tokenStorage.saveSession(tokens);return tokens.access_token as string;
   })().finally(()=>{state.promise=undefined;});}
  next=await state.promise;
 }
 if(!next)return response;headers.set('Authorization','Bearer '+next);response=await fetchFromCore(endpoint,{...options,headers});if(response.status===401&&tokenStorage.getAccessToken()===next)expireSession();return response;
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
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

  const response = await authorizedFetch(endpoint, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail?.message ?? body?.detail ?? body?.message;
    throw Object.assign(new Error(apiErrorMessage(response.status, detail)), {status: response.status});
  }

  const data = response.status === 204 ? undefined as T : await response.json() as T;
  // Navigation tasks follow successful business changes, including automatic
  // grading on GET. The shared store coalesces refreshes across all remotes.
  if (typeof window !== 'undefined' && (!['GET','HEAD'].includes((options.method || 'GET').toUpperCase())
      || /^\/api\/v1\/student\/quiz-assignments\/[^/?]+$/.test(endpoint))
      && !endpoint.startsWith('/api/v1/auth/') && !endpoint.startsWith('/api/v1/notifications')) {
    dispatchEvent(new Event('ah-work-items-changed'));
  }
  return data;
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


export function newPasswordError(password:string):string {
  if(password.length<8||new TextEncoder().encode(password).length>72)return 'Mật khẩu cần từ 8 ký tự và tối đa 72 byte UTF-8.';
  const value=password.toLowerCase();
  if(new Set(value).size<3||['12345678','123456789','1234567890','abcdefgh','qwertyui','qwerty123','password','password123'].includes(value))return 'Mật khẩu quá dễ đoán; không dùng chuỗi lặp, dãy số hoặc mật khẩu phổ biến.';
  return '';
}
