import type { AuthUser, UserRole } from '@adaptive-history/shared-types';
import {remoteForTab} from './components/workspaceNavigation';
import type { WorkspaceCode } from './components/RoleContextSwitcher';

export type ShellRoute =
  | { page: 'home' }
  | { page: 'register' }
  | { page: 'login'; targetRole?: UserRole }
  | { page: 'portal'; role: UserRole; tab: string };

const portals: Record<UserRole, { path: string; defaultTab: string; tabs: string[]; aliases: Record<string, string> }> = {
  PARENT: {path: 'parent', defaultTab: 'dashboard', tabs: ['dashboard', 'profile'], aliases: {}},
  STUDENT: {
    path: 'student', defaultTab: 'map',
    tabs: ['dashboard', 'my-classes', 'class-join', 'library', 'explore', 'map', 'lessons', 'cat', 'cat-result', 'assignments', 'review', 'review-3min', 'scanner', 'chat', 'notebook', 'profile'],
    aliases: { battle: 'dashboard', campaign: 'library', result: 'cat-result', progress: 'assignments', tasks: 'assignments', homework: 'assignments', 'cat-progress': 'assignments', scan: 'scanner', tutor: 'chat', companion: 'chat', notes: 'notebook' },
  },
  TEACHER: {
    path: 'teacher', defaultTab: 'today',
    tabs: ['parent-link-reviews', 'homeroom-students', 'homeroom-notices', 'today', 'materials', 'bank', 'shared-drafts', 'dag', 'advanced', 'classes', 'classrooms', 'assignments', 'results', 'profile', 'assistant-chat', 'voice-assistant', 'live-rooms'],
    aliases: {
      'campaign-editor': 'materials', dashboard: 'today', home: 'today', 'hom-nay': 'today', timetable: 'today',
      'lesson-plans': 'materials', 'slide-studio': 'materials', plans: 'materials', 'bai-giang': 'materials', 'giao-an': 'materials',
      'ai-assistant': 'materials', media: 'materials', library: 'materials', 'tu-lieu': 'materials', 'hoc-lieu': 'materials', questions: 'bank', 'question-bank': 'bank', 'cau-hoi': 'bank', editor: 'dag', curriculum: 'dag', 'knowledge-graph': 'dag', 'cay-su-kien': 'dag', drag: 'dag',
      assign: 'assignments', assignment: 'assignments', 'lop-hoc': 'classes',
      results: 'results', reports: 'results', report: 'results', overview: 'results', heatmap: 'results', 'bao-cao': 'results', 'tong-quan': 'results', 'ket-qua': 'results'
    },
  },
  ADMIN: {
    path: 'admin', defaultTab: 'users',
    tabs: ['users', 'guardrails', 'audit', 'system'],
    aliases: { rbac: 'users', 'tai-khoan': 'users', 'an-toan': 'guardrails', safety: 'guardrails', logs: 'audit', 'nhat-ky': 'audit', monitor: 'system', 'giam-sat': 'system', health: 'system' },
  },
};

/** Preserve supported deep links; match the subject-teacher remote's fallback. */
export function resolveWorkspaceTab(role: UserRole, tab: string, workspace?: WorkspaceCode): string {
  if(role==='STUDENT'&&workspace!=='PARENT'){
    if(tab==='notifications')return tab;
    const normalized=portals.STUDENT.aliases[tab]??tab;
    return portals.STUDENT.tabs.includes(normalized)?normalized:'dashboard';
  }
  if (['department-review','department-history','department-report'].includes(tab)) return role==='ADMIN'?'content-review-shared':'dashboard';
  if (tab === 'campaign') return 'library';
  if (tab === 'campaign-editor') return 'materials';
  if (role !== 'TEACHER' || workspace === 'PARENT' || tab === 'notifications') return tab;
  if(remoteForTab(tab,workspace||role))return tab;
  const config = portals.TEACHER;
  const normalized = config.aliases[tab] ?? tab;
  return config.tabs.includes(normalized) ? normalized : config.defaultTab;
}

export function portalRoute(role: UserRole, tab?: string): Extract<ShellRoute, { page: 'portal' }> {
  const config = portals[role];
  const normalized = config.aliases[tab ?? ''] ?? tab;
  return { page: 'portal', role, tab: config.tabs.includes(normalized ?? '') ? normalized! : config.defaultTab };
}

export function readShellRoute(location: { pathname: string; search: string }): ShellRoute {
  const [prefix, tab] = location.pathname.toLowerCase().split('/').filter(Boolean);
  const params = new URLSearchParams(location.search);
  const role = (Object.keys(portals) as UserRole[]).find(key => portals[key].path === prefix);
  if (role) {
    const route = portalRoute(role, tab);
    if (role === 'STUDENT' && route.tab === 'map') {
      if (params.get('catView') === 'exam') return portalRoute(role, 'cat');
      if (params.get('catView') === 'result') return portalRoute(role, 'cat-result');
      if (params.get('topicId')) return portalRoute(role, 'lessons');
    }
    return route;
  }
  if (prefix === 'login') {
    const targetRole = params.get('role') as UserRole;
    return { page: 'login', ...(Object.prototype.hasOwnProperty.call(portals, targetRole) ? { targetRole } : {}) };
  }
  if (prefix === 'register') return { page: 'register' };
  // Keep existing CAT links working after introducing explicit portal paths.
  if (!prefix && params.get('catView') === 'exam') return portalRoute('STUDENT', 'cat');
  if (!prefix && params.get('catView') === 'result') return portalRoute('STUDENT', 'cat-result');
  return { page: 'home' };
}

export function resolveShellRoute(location: { pathname: string; search: string }, user: Pick<AuthUser, 'role'> | null): ShellRoute {
  const requested = readShellRoute(location);
  if (requested.page !== 'portal') return requested;
  if (!user) return { page: 'login', targetRole: requested.role };
  // A stale URL from another account must never choose that account's portal.
  return user.role === requested.role ? requested : portalRoute(user.role);
}

export function shellRouteUrl(route: ShellRoute, search = ''): string {
  if (route.page === 'home') return '/';
  if (route.page === 'register') return '/register';
  if (route.page === 'login') return route.targetRole ? `/login?role=${route.targetRole}` : '/login';
  const source = new URLSearchParams(search);
  const params = new URLSearchParams();
  if (route.role === 'STUDENT') {
    if (['lessons', 'cat', 'cat-result', 'review'].includes(route.tab) && source.has('topicId')) {
      params.set('topicId', source.get('topicId')!);
    }
    if (route.tab === 'cat' || route.tab === 'cat-result') {
      params.set('catView', route.tab === 'cat' ? 'exam' : 'result');
      if (source.has('catSession')) params.set('catSession', source.get('catSession')!);
    }
  }
  const query = params.toString();
  return `/${portals[route.role].path}/${route.tab}${query ? `?${query}` : ''}`;
}
