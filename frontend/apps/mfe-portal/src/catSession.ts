import { api, tokenStorage, type AuthUser, type CATSessionState, type CATStopReason } from '@adaptive-history/shared-types';

const starts = new Map<string, Promise<CATSessionState>>();
const owner = () => tokenStorage.getUser<AuthUser>()?.id ?? 'anonymous';
const key = (topic?: string) => `ah_cat:${owner()}:${topic || 'all'}`;

export const stopLabels: Record<CATStopReason, string> = {
  MANUAL_FINISH: 'Đã kết thúc bài kiểm tra theo yêu cầu',
  PRECISION_REACHED: 'Đạt độ chính xác yêu cầu',
  MAX_QUESTIONS: 'Đạt số câu tối đa',
  BANK_EXHAUSTED: 'Đã hết câu hỏi hợp lệ trong phạm vi kiểm tra',
};

export function rememberCat(session: CATSessionState, topic?: string) {
  localStorage.setItem(key(topic), session.session_id);
  localStorage.setItem(`ah_cat_latest:${owner()}`, session.session_id);
  const url = new URL(window.location.href);
  url.searchParams.set('catSession', session.session_id);
  url.searchParams.set('catView', 'exam');
  window.history.replaceState(null, '', url);
}

export function lastCatId() {
  return new URLSearchParams(window.location.search).get('catSession') || localStorage.getItem(`ah_cat_latest:${owner()}`);
}

export function restoreOrStartCat(topic?: string, fresh = false): Promise<CATSessionState> {
  const scope = key(topic);
  if (starts.has(scope)) return starts.get(scope)!;
  const operation = (async () => {
    if (!tokenStorage.getAccessToken()) throw new Error('Vui lòng đăng nhập tài khoản học sinh để làm bài kiểm tra.');
    const requestKey = `${scope}:start_request`;
    // Resolve a possibly committed start before an older URL/storage session.
    // Retrying must reuse the same idempotency key even for a fresh-start click.
    const pendingRequest = localStorage.getItem(requestKey);
    const config = topic ? { min_questions: 1, max_questions: 10 } : {};
    if (pendingRequest) return api.startCat(topic, undefined, config, pendingRequest);
    if (!fresh) {
      const id = new URLSearchParams(window.location.search).get('catSession') || localStorage.getItem(scope);
      if (id) return api.getCatSession(id);
      const active = await api.getActiveCat(topic);
      if (active) return active;
    }
    const requestId = crypto.randomUUID();
    localStorage.setItem(requestKey, requestId);
    return api.startCat(topic, undefined, config, requestId);
  })().then(session => {
    rememberCat(session, topic);
    localStorage.removeItem(`${scope}:start_request`);
    return session;
  }).finally(() => starts.delete(scope));
  starts.set(scope, operation);
  return operation;
}

export function questionStartedAt(sessionId: string, questionId: string) {
  const timerKey = `ah_cat_time:${owner()}:${sessionId}:${questionId}`;
  const stored = Number(localStorage.getItem(timerKey));
  const started = stored > 0 && stored <= Date.now() ? stored : Date.now();
  localStorage.setItem(timerKey, String(started));
  return started;
}

export function navigateCat(tab: string, onNavigate?: (tab: string) => void, sessionId?: string) {
  const url = new URL(window.location.href);
  url.searchParams.delete('catView');
  url.searchParams.delete('catSession');
  if (tab === 'cat' || tab === 'cat-result') {
    url.searchParams.set('catView', tab === 'cat' ? 'exam' : 'result');
    if (sessionId) url.searchParams.set('catSession', sessionId);
  }
  window.history.replaceState(null, '', url);
  if (onNavigate) onNavigate(tab);
  else window.location.assign(url.toString());
}
