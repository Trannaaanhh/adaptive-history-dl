/// <reference types="vite/client" />
import type { RoleAccount, UserRole } from '../../../packages/shared-types';

export type Role = UserRole;
export type Account = RoleAccount;
export type Tokens = { access_token: string; refresh_token: string; user: Account };

const base = import.meta.env.VITE_CORE_API_URL || 'http://localhost:8000';
const key = 'adaptive-history-auth';

type ValidationIssue = { loc?: (string | number)[]; msg?: string };

function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = body.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const fieldNames: Record<string, string> = {
        full_name: 'Họ và tên', email: 'Email', class_code: 'Mã lớp',
        username: 'Tên đăng nhập', password: 'Mật khẩu',
      };
      const messages = (detail as ValidationIssue[]).map(issue => {
        if (!issue || typeof issue.msg !== 'string') return '';
        const field = issue.loc?.[issue.loc.length - 1];
        const label = typeof field === 'string' ? fieldNames[field] || field : '';
        return `${label ? `${label}: ` : ''}${issue.msg.replace(/^Value error,\s*/i, '')}`;
      }).filter(Boolean);
      if (messages.length) return messages.join('; ');
    }
  }
  return `Lỗi ${status}`;
}

export function savedTokens(): Tokens | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) || localStorage.getItem(key) || 'null') as Tokens | null;
  } catch { return null; }
}
export function saveTokens(tokens: Tokens, remember: boolean) {
  sessionStorage.removeItem(key); localStorage.removeItem(key);
  (remember ? localStorage : sessionStorage).setItem(key, JSON.stringify(tokens));
}
export function clearTokens() { sessionStorage.removeItem(key); localStorage.removeItem(key); }

export async function api<T>(path: string, init: RequestInit = {}, authenticated = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (authenticated) {
    const access = savedTokens()?.access_token;
    if (access) headers.set('Authorization', `Bearer ${access}`);
  }
  let response = await fetch(`${base}/api/v1${path}`, { ...init, headers });
  if (response.status === 401 && authenticated) {
    const saved = savedTokens();
    if (saved) {
      const remember = !!localStorage.getItem(key);
      const renewed = await fetch(`${base}/api/v1/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: saved.refresh_token }) });
      if (renewed.ok) {
        const fresh = await renewed.json() as Tokens;
        saveTokens(fresh, remember);
        headers.set('Authorization', `Bearer ${fresh.access_token}`);
        response = await fetch(`${base}/api/v1${path}`, { ...init, headers });
      } else clearTokens();
    }
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => ({}));
    throw new Error(errorMessage(body, response.status));
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export async function restoreSession(): Promise<Tokens | null> {
  const saved = savedTokens();
  if (!saved) return null;
  const remember = !!localStorage.getItem(key);
  try {
    const user = await api<Account>('/auth/me', {}, true);
    return { ...saved, user };
  } catch {
    try {
      const fresh = await api<Tokens>('/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: saved.refresh_token }) });
      saveTokens(fresh, remember);
      return fresh;
    } catch { clearTokens(); return null; }
  }
}
