// Unit tests of recovery/storage control flow only. Browser smoke uses real APIs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = await readFile(new URL('../frontend/apps/mfe-portal/src/catSession.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function environment(overrides = {}) {
  const storage = new Map();
  let href = 'http://localhost/?catView=exam';
  const identity = { id: 'student', signedIn: true };
  const calls = [];
  const api = {
    getCatSession: async id => { calls.push(['get', id]); return { session_id: id }; },
    getActiveCat: async () => { calls.push(['active']); return null; },
    startCat: async (...args) => { calls.push(['start', args[3]]); return { session_id: 'new-session' }; },
    ...overrides,
  };
  const context = {
    exports: {}, URL, URLSearchParams, crypto: { randomUUID },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    window: {
      get location() { return { href, search: new URL(href).search, assign: value => { href = value; } }; },
      history: { replaceState: (_a, _b, url) => { href = String(url); } },
    },
    require: () => ({ api, tokenStorage: { getUser: () => identity, getAccessToken: () => identity.signedIn ? 'unit-test-token' : null } }),
  };
  vm.runInNewContext(js, context);
  return { helpers: context.exports, api, storage, identity, calls, get href() { return href; }, set href(value) { href = value; } };
}

test('lost fresh-start response retries its key before an older completed session', async () => {
  const e = environment();
  e.storage.set('ah_cat:student:all', 'old-completed');
  e.href = 'http://localhost/?catView=exam&catSession=old-completed';
  let attempts = 0;
  const keys = [];
  e.api.startCat = async (_topic, _student, _config, key) => {
    keys.push(key);
    if (++attempts === 1) throw new Error('response lost after commit');
    return { session_id: 'new-active' };
  };
  await assert.rejects(e.helpers.restoreOrStartCat(undefined, true));
  assert.ok(e.storage.has('ah_cat:student:all:start_request'));
  const resumed = await e.helpers.restoreOrStartCat();
  assert.equal(resumed.session_id, 'new-active');
  assert.equal(keys[0], keys[1]);
  assert.equal(e.calls.length, 0, 'Older URL/session must not be fetched during start recovery');
  assert.equal(e.storage.has('ah_cat:student:all:start_request'), false);
});

test('concurrent starts reuse one in-flight promise and one start request', async () => {
  const e = environment();
  const first = e.helpers.restoreOrStartCat();
  const second = e.helpers.restoreOrStartCat();
  assert.equal(first, second);
  await first;
  assert.equal(e.calls.filter(call => call[0] === 'start').length, 1);
});

test('refresh restores the remembered server session without creating another', async () => {
  const e = environment();
  e.storage.set('ah_cat:student:all', 'remembered');
  const current = await e.helpers.restoreOrStartCat();
  assert.equal(current.session_id, 'remembered');
  assert.equal(e.calls.length, 1);
  assert.equal(e.calls[0][0], 'get');
  assert.equal(new URL(e.href).searchParams.get('catSession'), 'remembered');
});

test('signed-out recovery makes no API call', async () => {
  const e = environment();
  e.identity.signedIn = false;
  await assert.rejects(e.helpers.restoreOrStartCat());
  assert.equal(e.calls.length, 0);
});

test('remembered sessions use separate owner and topic keys', async () => {
  const e = environment();
  e.helpers.rememberCat({ session_id: 'student-topic-a' }, 'topic-a');
  e.identity.id = 'another-student';
  e.helpers.rememberCat({ session_id: 'other-topic-a' }, 'topic-a');
  assert.equal(e.storage.get('ah_cat:student:topic-a'), 'student-topic-a');
  assert.equal(e.storage.get('ah_cat:another-student:topic-a'), 'other-topic-a');
});
