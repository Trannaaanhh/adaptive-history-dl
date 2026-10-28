import { test, expect } from '@playwright/test';
import { portalRoute, readShellRoute, resolveShellRoute, shellRouteUrl } from '../frontend/apps/shell/src/routing';
import type { UserRole } from '../frontend/packages/shared-types';

const location = (path: string) => new URL(path, 'http://localhost:3000');

for (const [role, path, tab] of [
  ['STUDENT', '/student/notebook', 'notebook'],
  ['TEACHER', '/teacher/questions', 'questions'],
  ['ADMIN', '/admin/guardrails', 'guardrails'],
] as const) {
  test(`${role} reload keeps the selected page`, () => {
    expect(resolveShellRoute(location(path), { role })).toEqual({ page: 'portal', role, tab });
    expect(shellRouteUrl(portalRoute(role, tab))).toBe(path);
  });

  test(`${role} must sign in before opening a protected page`, () => {
    expect(resolveShellRoute(location(path), null)).toEqual({ page: 'login', targetRole: role });
  });
}

for (const role of ['STUDENT', 'ADMIN'] as UserRole[]) {
  test(`stale teacher URL cannot open the teacher portal for ${role}`, () => {
    expect(resolveShellRoute(location('/teacher/report'), { role })).toEqual(portalRoute(role));
  });
}

test('a teacher cannot restore an admin or student page', () => {
  for (const path of ['/admin/users', '/student/map']) {
    expect(resolveShellRoute(location(path), { role: 'TEACHER' })).toEqual(portalRoute('TEACHER'));
  }
});

test('home, login and registration survive reload without a portal redirect', () => {
  for (const [path, page] of [['/', 'home'], ['/login', 'login'], ['/register', 'register']] as const) {
    expect(resolveShellRoute(location(path), { role: 'ADMIN' })).toEqual({ page });
  }
  expect(readShellRoute(location('/login?role=ADMIN'))).toEqual({ page: 'login', targetRole: 'ADMIN' });
});

test('old teacher aliases resolve to canonical routes', () => {
  expect(shellRouteUrl(readShellRoute(location('/teacher/dag')))).toBe('/teacher/drag');
  expect(shellRouteUrl(readShellRoute(location('/teacher/classes')))).toBe('/teacher/report');
  expect(shellRouteUrl(readShellRoute(location('/admin/monitor')))).toBe('/admin/system');
});

test('CAT reload retains the view, topic and session', () => {
  for (const [view, tab] of [['exam', 'cat'], ['result', 'cat-result']] as const) {
    const oldUrl = location(`/?catView=${view}&catSession=test-session&topicId=test-topic`);
    const route = resolveShellRoute(oldUrl, { role: 'STUDENT' });
    expect(route).toEqual(portalRoute('STUDENT', tab));
    const next = location(shellRouteUrl(route, oldUrl.search));
    expect(next.pathname).toBe(`/student/${tab}`);
    expect(next.searchParams.get('catSession')).toBe('test-session');
    expect(next.searchParams.get('topicId')).toBe('test-topic');
  }
});

test('leaving CAT clears its query so refresh cannot reopen it', () => {
  const query = '?catView=exam&catSession=test-session&topicId=test-topic';
  expect(shellRouteUrl(portalRoute('STUDENT', 'map'), query)).toBe('/student/map');
  expect(shellRouteUrl(portalRoute('STUDENT', 'notebook'), query)).toBe('/student/notebook');
  expect(shellRouteUrl(portalRoute('ADMIN'), query)).toBe('/admin/users');
  expect(shellRouteUrl({ page: 'home' }, query)).toBe('/');
});

test('lesson deep links retain their topic', () => {
  const url = location('/student/map?topicId=test-topic');
  const route = resolveShellRoute(url, { role: 'STUDENT' });
  expect(shellRouteUrl(route, url.search)).toBe('/student/lessons?topicId=test-topic');
});

test('unknown tabs fall back within the authenticated role', () => {
  expect(resolveShellRoute(location('/admin/unknown'), { role: 'ADMIN' })).toEqual(portalRoute('ADMIN'));
  expect(readShellRoute(location('/teacher-other/report'))).toEqual({ page: 'home' });
});
