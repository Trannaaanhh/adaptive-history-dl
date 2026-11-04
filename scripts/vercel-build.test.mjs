import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentEnv} from './vercel-build.mjs';

const valid = {
  VITE_CORE_API_URL: 'https://core.example.com/',
  VITE_SHELL_URL: 'https://shell.example.com/',
  VITE_PORTAL_URL: 'https://portal.example.com/assets/remoteEntry.js',
  VITE_TEACHER_URL: 'https://teacher.example.com/assets/remoteEntry.js',
  VITE_ADMIN_URL: 'https://admin.example.com/assets/remoteEntry.js',
};
test('canonical origins avoid doubled API slashes without changing input', () => {
  const result = deploymentEnv('shell', valid);
  assert.equal(result.VITE_CORE_API_URL, 'https://core.example.com');
  assert.equal(result.VITE_SHELL_URL, 'https://shell.example.com');
  assert.equal(valid.VITE_CORE_API_URL, 'https://core.example.com/');
});
test('missing API URL fails instead of deploying a localhost fallback', () => {
  assert.throws(() => deploymentEnv('mfe-admin', {}), /Missing VITE_CORE_API_URL/);
});
test('all shell remotes must reference the federation entry', () => {
  for (const key of ['VITE_PORTAL_URL','VITE_TEACHER_URL','VITE_ADMIN_URL']) {
    assert.throws(() => deploymentEnv('shell', {...valid, [key]: 'https://remote.example.com/'}), new RegExp(key));
    assert.throws(() => deploymentEnv('shell', {...valid, [key]: ''}), new RegExp(key));
  }
});
test('rejects private credentials, localhost, HTTP and internal Render port without disclosing values', () => {
  for (const value of ['https://user:secret@example.com/', 'http://example.com/', 'https://localhost/', 'https://core.onrender.com:10000/']) {
    assert.throws(() => deploymentEnv('mfe-admin', {VITE_CORE_API_URL:value}), (error) => !error.message.includes('secret'));
  }
});
test('API endpoint paths are not valid base origins', () => {
  for (const path of ['api/v1', 'ready', '?token=secret', '#test']) {
    assert.throws(() => deploymentEnv('mfe-admin', {VITE_CORE_API_URL:'https://core.example.com/'+path}), /only the API origin/);
  }
});
test('independent remotes need API URL but not federation URLs at first deploy', () => {
  for (const app of ['mfe-admin','mfe-teacher','mfe-portal']) {
    assert.equal(deploymentEnv(app, {VITE_CORE_API_URL:valid.VITE_CORE_API_URL}).VITE_CORE_API_URL, 'https://core.example.com');
  }
});
