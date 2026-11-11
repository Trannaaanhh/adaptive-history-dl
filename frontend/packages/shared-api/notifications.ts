import {apiFetch} from '../shared-types/apiClient';
import type {NotificationPage, NotificationTarget, NotificationSummary} from '../shared-types/notifications';

const path = '/api/v1/notifications';
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener('abort', abort, {once:true});
  const timer = setTimeout(abort, 15000);
  try {return await apiFetch<T>(endpoint, {...options, signal:controller.signal});}
  finally {clearTimeout(timer); options.signal?.removeEventListener('abort', abort);}
}
export const notificationsApi = {
  list: (page = 1, signal?: AbortSignal, state='all', activeOnly=false) => request<NotificationPage>(`${path}?page=${page}&page_size=10&state=${encodeURIComponent(state)}&active_only=${activeOnly}`, {signal, cache: 'no-store'}),
  get: (id:string,signal?:AbortSignal)=>request<import('../shared-types/notifications').NotificationItem>(`${path}/${encodeURIComponent(id)}`,{signal,cache:'no-store'}),
  count: (signal?: AbortSignal,workspace?:string) => request<NotificationSummary>(path + '/unread-count', {signal, cache: 'no-store',headers:workspace?{'X-Active-Role':workspace}:undefined}),
  read: (id: string, signal?: AbortSignal) => request<{read: boolean}>(`${path}/${encodeURIComponent(id)}/read`, {method: 'POST', signal}),
  readAll: (signal?: AbortSignal) => request<{updated: number}>(path + '/read-all', {method: 'POST', signal}),
  open: (id: string, signal?: AbortSignal) => request<NotificationTarget>(`${path}/${encodeURIComponent(id)}/open`, {method: 'POST', signal}),
};

/** Keep existing callback routing, class selection and workspace switching. */
export function navigateNotification(target: NotificationTarget, userId: string, onNavigate?: (tab: string) => void) {
  const key = `ah_workspace:${userId}`;
  if (localStorage.getItem(key) !== target.workspace) {
    localStorage.setItem(key, target.workspace);
    dispatchEvent(new Event('ah-workspace-changed'));
  }
  if (target.params.classroomId) {
    localStorage.setItem(`ah_active_class:${userId}`, target.params.classroomId);
    dispatchEvent(new Event('ah-class-changed'));
  }
  const url = new URL(location.href);
  for (const param of ['assignmentId', 'assignmentInfoId', 'classroomId', 'documentId', 'document', 'studentId', 'notificationId', 'questionId', 'requestId', 'attemptId', 'catView', 'catSession', 'topicId']) url.searchParams.delete(param);
  for (const [key, value] of Object.entries(target.params)) url.searchParams.set(key, value);
  url.searchParams.set('view', 'workspace');
  url.searchParams.set('tab', target.tab);
  history.replaceState(null, '', url);
  if (onNavigate) onNavigate(target.tab);
  else location.assign(url.toString());
  dispatchEvent(new Event('ah-notification-navigation'));
}
