// Real Core -> AI -> PostgreSQL flow. Only a connection failure is injected.
// Prerequisite: docker-compose.cat-test.yml + prepare_cat_browser.py + frontend build.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const apiBase = process.env.CAT_TEST_API_URL || 'http://127.0.0.1:18000';
const password = process.env.CAT_BROWSER_PASSWORD;
assert.ok(password && password.length >= 12, 'Set the ephemeral CAT_BROWSER_PASSWORD used by prepare_cat_browser');
if (!['localhost', '127.0.0.1'].includes(new URL(apiBase).hostname) || new URL(apiBase).port !== '18000') {
  throw new Error('Browser tests must use the isolated CAT test service on port 18000');
}
let ready = false;
for (let attempt = 0; attempt < 40; attempt += 1) {
  try { ready = (await fetch(`${apiBase}/health`)).ok; } catch { /* wait for test runner startup */ }
  if (ready) break;
  await new Promise(resolve => setTimeout(resolve, 500));
}
assert.ok(ready, 'Isolated CAT test service must be running before browser tests');
const login = await fetch(`${apiBase}/api/v1/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'cat_browser', password }),
});
assert.equal(login.status, 200, await login.clone().text());
const tokens = await login.json();
const root = fileURLToPath(new URL('../frontend/apps/mfe-portal', import.meta.url));
const server = await preview({ configFile: false, root, preview: { host: '127.0.0.1', port: 4176, strictPort: true } });
const output = new URL('../output/module4-cat/', import.meta.url);
await mkdir(output, { recursive: true });
let browser;
let shellServer;
try {
  browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(({ tokens, apiBase }) => {
    window.__CORE_API_URL__ = apiBase;
    localStorage.setItem('ah_access_token', tokens.access_token);
    localStorage.setItem('ah_refresh_token', tokens.refresh_token);
    localStorage.setItem('ah_user', JSON.stringify(tokens.user));
  }, { tokens, apiBase });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let failInitial = true;
  await page.route('**/api/v1/cat/sessions/active*', async route => {
    if (failInitial) { failInitial = false; await route.abort('connectionfailed'); }
    else await route.continue();
  });
  await page.goto('http://127.0.0.1:4176/?catView=exam');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByRole('radiogroup')).toBeVisible();
  const id = new URL(page.url()).searchParams.get('catSession');
  assert.ok(id, 'Session URL must be persisted');
  const realGet = async path => {
    const response = await fetch(`${apiBase}${path}`, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };
  let state = await realGet(`/api/v1/cat/sessions/${id}`);
  const seen = new Set();
  let submitCalls = 0;
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/v1/cat/submit') submitCalls += 1; });

  async function answerNext(doubleClick = false) {
    const currentId = state.question.id;
    assert.ok(!seen.has(currentId), 'Question must not repeat');
    seen.add(currentId);
    const submit = page.getByRole('button', { name: 'Nộp đáp án', exact: true });
    await expect(submit).toBeDisabled();
    await page.getByRole('radio').nth(state.total_questions_answered % 4).click();
    const wait = page.waitForResponse(response => response.url().endsWith('/api/v1/cat/submit') && response.request().method() === 'POST');
    await submit.click(doubleClick ? { clickCount: 2, delay: 20 } : {});
    const response = await wait;
    assert.equal(response.status(), 200, await response.text());
    const body = await response.json();
    assert.equal(body.is_correct, null);
    assert.equal(body.explanation, null);
    state = body.session;
    if (!state.is_completed) {
      await expect(page.locator('.cat-question-prompt')).toHaveText(state.question.content);
      await expect(page.getByRole('button', { name: 'Nộp đáp án', exact: true })).toBeDisabled();
      await expect(page.getByText('Đáp án đúng:', { exact: false })).toHaveCount(0);
    } else {
      await expect(page.getByRole('button', { name: 'Xem kết quả', exact: true })).toBeVisible();
    }
  }

  const before = state.total_questions_answered;
  await answerNext(true);
  assert.equal(submitCalls, 1, 'Double click must generate only one submission');
  assert.equal(state.total_questions_answered, before + 1);
  await page.reload();
  await expect(page.getByRole('radiogroup')).toBeVisible();
  const resumed = await realGet(`/api/v1/cat/sessions/${id}`);
  assert.deepEqual(resumed, state, 'Refresh must retain exact pending question and count');
  assert.equal(new URL(page.url()).searchParams.get('catSession'), id);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('radiogroup')).toBeVisible();
  await page.getByRole('radiogroup').scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Exam must not overflow mobile viewport');
  await page.screenshot({ path: fileURLToPath(new URL('exam-mobile.png', output)), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (let index = 0; !state.is_completed && index < 20; index += 1) await answerNext();
  assert.ok(state.is_completed && state.stop_reason, 'CAT must finish within configured maximum');
  const actual = await realGet(`/api/v1/cat/sessions/${id}/result`);
  await page.getByRole('button', { name: 'Xem kết quả', exact: true }).click();
  await expect(page.getByTestId('cat-theta')).toHaveText(actual.session.current_theta.toFixed(3));
  await expect(page.getByTestId('cat-posterior-sd')).toHaveText(actual.session.posterior_sd.toFixed(3));
  await expect(page.getByTestId('cat-answered')).toHaveText(String(actual.session.total_questions_answered));
  await expect(page.locator('.cat-result-item')).toHaveCount(actual.items.length);
  assert.equal(new URL(page.url()).searchParams.get('catView'), 'result');
  await page.screenshot({ path: fileURLToPath(new URL('result-desktop.png', output)), fullPage: true });
  await page.reload();
  await expect(page.getByTestId('cat-theta')).toHaveText(actual.session.current_theta.toFixed(3));
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.getByTestId('cat-answered')).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Result must not overflow 320px viewport');
  await page.screenshot({ path: fileURLToPath(new URL('result-mobile.png', output)), fullPage: true });
  // Exercise the actual shell and its federated portal. Proxy only static assets
  // to this build; API responses still come from the isolated real Core service.
  shellServer = await preview({ configFile: false,
    root: fileURLToPath(new URL('../frontend/apps/shell', import.meta.url)),
    preview: { host: '127.0.0.1', port: 4177, strictPort: true } });
  const shellPage = await context.newPage();
  shellPage.on('pageerror', error => errors.push(error.message));
  await shellPage.route('http://localhost:3001/**', route => route.continue({
    url: route.request().url().replace('http://localhost:3001', 'http://127.0.0.1:4176'),
  }));
  await shellPage.route('http://localhost:8000/**', route => route.continue({
    url: route.request().url().replace('http://localhost:8000', apiBase),
  }));
  await shellPage.goto(`http://127.0.0.1:4177/?catView=result&catSession=${id}`);
  await expect(shellPage.getByTestId('cat-theta')).toHaveText(actual.session.current_theta.toFixed(3));
  await shellPage.reload();
  await expect(shellPage.getByTestId('cat-answered')).toHaveText(String(actual.items.length));
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  const report = { passed: true, session_id: id, answered: state.total_questions_answered, submit_requests: submitCalls,
    stop_reason: state.stop_reason, theta: state.current_theta, posterior_sd: state.posterior_sd,
    checks: ['real HTTP Core/AI/PostgreSQL', 'initial error and retry', 'double-click guard', 'refresh/resume',
      'answer keys hidden during CAT', 'Fisher-selected next questions', 'real completed result', 'result refresh',
      '390px exam and 320px result responsive', 'shell federated CAT deep-link and refresh', 'no uncaught browser errors'] };
  await writeFile(new URL('browser-result.json', output), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (browser) await browser.close();
  if (shellServer) await shellServer.httpServer.close();
  await server.httpServer.close();
}
