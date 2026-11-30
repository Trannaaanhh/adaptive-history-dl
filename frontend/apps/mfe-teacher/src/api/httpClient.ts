import {apiErrorMessage} from '@adaptive-history/shared-types';

const API_BASE_URL = (import.meta.env.VITE_CORE_API_URL ?? '').replace(/\/+$/, '');
const API_V1_PREFIX = `${API_BASE_URL}/api/v1`;

export const AUTH_TOKEN_STORAGE_KEY = 'adaptive_history_access_token';
export const AUTH_USER_STORAGE_KEY = 'adaptive_history_user';

export type ApiErrorKind =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'DUPLICATE_CODE'
  | 'HAS_DEPENDENCIES'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN';

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;
  userMessage: string;
  fieldErrors: Record<string, string>;

  constructor(params: {
    status: number;
    kind: ApiErrorKind;
    userMessage: string;
    fieldErrors?: Record<string, string>;
  }) {
    super(params.userMessage);
    this.name = 'ApiError';
    this.status = params.status;
    this.kind = params.kind;
    this.userMessage = params.userMessage;
    this.fieldErrors = params.fieldErrors ?? {};
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || import.meta.env.VITE_TEACHER_TOKEN || null;
  } catch {
    return import.meta.env.VITE_TEACHER_TOKEN || null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

function translatePydanticFieldMessage(field: string, rawMsg: string): string {
  const lower = rawMsg.toLowerCase();
  const fieldLabelMap: Record<string, string> = {
    code: 'Mã định danh',
    title: 'Tiêu đề',
    summary: 'Tóm tắt',
    description: 'Mô tả',
    order_index: 'Thứ tự',
    event_date: 'Mốc thời gian',
    location: 'Địa danh',
    content_markdown: 'Nội dung bài học',
    topic_id: 'Chủ đề',
    chapter_id: 'Chương',
  };
  const label = fieldLabelMap[field] || field;

  if (lower.includes('at least 1 character') || lower.includes('cannot be null') || lower.includes('field required')) {
    return `${label} là bắt buộc, không được để trống.`;
  }
  if (lower.includes('at most 50 characters')) {
    return `${label} không được vượt quá 50 ký tự.`;
  }
  if (lower.includes('at most 150 characters')) {
    return `${label} không được vượt quá 150 ký tự.`;
  }
  if (lower.includes('at most 200 characters')) {
    return `${label} không được vượt quá 200 ký tự.`;
  }
  if (lower.includes('valid integer')) {
    return `${label} phải là số nguyên hợp lệ.`;
  }
  return `${label} không hợp lệ.`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const status = response.status;
  let body: unknown = null;

  try {
    body = await response.json();
  } catch {
    body = null;
  }

  const detail =
    body && typeof body === 'object' && 'detail' in body
      ? (body as { detail: unknown }).detail
      : null;

  if (status === 401) {
    return new ApiError({
      status: 401,
      kind: 'UNAUTHORIZED',
      userMessage: 'Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập tài khoản Giáo viên.',
    });
  }

  if (status === 403) {
    return new ApiError({
      status: 403,
      kind: 'FORBIDDEN',
      userMessage: 'Bạn không có quyền thực hiện thao tác này.',
    });
  }

  if (status === 404) {
    return new ApiError({
      status: 404,
      kind: 'NOT_FOUND',
      userMessage: 'Dữ liệu không còn tồn tại. Vui lòng tải lại.',
    });
  }

  if (status === 409) {
    const detailText = typeof detail === 'string' ? detail.toLowerCase() : '';
    if (detailText.includes('prerequisite relation already exists')) {
      return new ApiError({
        status: 409,
        kind: 'DUPLICATE_CODE',
        userMessage: 'Quan hệ tiên quyết này đã tồn tại.',
      });
    }

    if (detailText.includes('graph relations still reference it')) {
      return new ApiError({
        status: 409,
        kind: 'HAS_DEPENDENCIES',
        userMessage: 'Không thể xóa chủ đề vì vẫn còn quan hệ trong đồ thị.\nHãy xóa các quan hệ trước.',
      });
    }

    if (detailText.includes('code already exists') || detailText.includes('duplicate') || detailText.includes('uq_')) {
      return new ApiError({
        status: 409,
        kind: 'DUPLICATE_CODE',
        userMessage: 'Mã định danh (code) đã tồn tại trong phạm vi này.',
        fieldErrors: {
          code: 'Mã định danh (code) đã tồn tại. Vui lòng chọn mã khác.',
        },
      });
    }

    if (detailText.includes('chapter')) {
      return new ApiError({
        status: 409,
        kind: 'HAS_DEPENDENCIES',
        userMessage: 'Không thể xóa chủ đề vì vẫn còn chương.\nHãy xóa hoặc di chuyển các chương trước.',
      });
    }

    if (detailText.includes('lesson')) {
      return new ApiError({
        status: 409,
        kind: 'HAS_DEPENDENCIES',
        userMessage: 'Không thể xóa chương vì vẫn còn bài học.\nHãy xóa hoặc di chuyển các bài học trước.',
      });
    }

    return new ApiError({
      status: 409,
      kind: 'HAS_DEPENDENCIES',
      userMessage: 'Không thể thực hiện thao tác do xung đột dữ liệu hoặc còn dữ liệu phụ thuộc.',
    });
  }

  if (status === 422) {
    const detailText = typeof detail === 'string' ? detail.toLowerCase() : '';
    if (detailText.includes('cycle') || detailText.includes('chu trình')) {
      return new ApiError({
        status: 422,
        kind: 'VALIDATION_ERROR',
        userMessage: 'Không thể tạo quan hệ vì sẽ tạo chu trình trong đồ thị.',
      });
    }

    if (detailText.includes('cannot be a prerequisite of itself') || detailText.includes('self')) {
      return new ApiError({
        status: 422,
        kind: 'VALIDATION_ERROR',
        userMessage: 'Chủ đề nguồn và chủ đề đích phải khác nhau.',
      });
    }

    const fieldErrors: Record<string, string> = {};
    if (Array.isArray(detail)) {
      for (const item of detail) {
        if (item && typeof item === 'object' && 'loc' in item) {
          const loc = Array.isArray((item as { loc: unknown }).loc)
            ? ((item as { loc: unknown[] }).loc as Array<string | number>)
            : [];
          const fieldName = String(loc[loc.length - 1] ?? '');
          const rawMsg =
            typeof (item as { msg?: unknown }).msg === 'string'
              ? ((item as { msg: string }).msg as string)
              : 'Dữ liệu không hợp lệ';
          if (fieldName && fieldName !== 'body') {
            fieldErrors[fieldName] = translatePydanticFieldMessage(fieldName, rawMsg);
          }
        }
      }
    }

    const fallbackUserMessage = typeof detail === 'string' && detail.trim()
      ? apiErrorMessage(status, detail)
      : 'Dữ liệu nhập chưa hợp lệ. Vui lòng kiểm tra lại các trường báo đỏ.';

    return new ApiError({
      status: 422,
      kind: 'VALIDATION_ERROR',
      userMessage: fallbackUserMessage,
      fieldErrors,
    });
  }

  return new ApiError({
    status,
    kind: 'UNKNOWN',
    userMessage: 'Đã xảy ra lỗi. Vui lòng thử lại.',
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_V1_PREFIX}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError({
      status: 0,
      kind: 'UNKNOWN',
      userMessage: 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.',
    });
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError({
      status: response.status,
      kind: 'UNKNOWN',
      userMessage: 'Đã xảy ra lỗi. Vui lòng thử lại.',
    });
  }
}
