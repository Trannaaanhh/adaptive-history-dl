import {spawnSync} from 'node:child_process';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const apps = new Set(['shell', 'mfe-portal', 'mfe-teacher', 'mfe-admin']);

function publicUrl(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}. Set it in Vercel Environment Variables before rebuilding.`);
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be a valid public HTTPS URL.`); }
  if (url.protocol !== 'https:' || url.username || url.password ||
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost')) {
    throw new Error(`${name} must be a public HTTPS URL without credentials.`);
  }
  if (url.hostname.endsWith('.onrender.com') && url.port) {
    throw new Error(`${name}: use the public Render HTTPS URL without an internal port.`);
  }
  return url;
}

export function deploymentEnv(app, input) {
  if (!apps.has(app)) throw new Error('Unknown frontend workspace.');
  const env = {...input};
  const api = publicUrl(env, 'VITE_CORE_API_URL');
  if (api.pathname !== '/' || api.search || api.hash) {
    throw new Error('VITE_CORE_API_URL must contain only the API origin, without /api/v1 or /ready.');
  }
  env.VITE_CORE_API_URL = api.origin;
  if (env.VITE_SHELL_URL) {
    const shell = publicUrl(env, 'VITE_SHELL_URL');
    if (shell.pathname !== '/' || shell.search || shell.hash) {
      throw new Error('VITE_SHELL_URL must contain only the Shell origin.');
    }
    env.VITE_SHELL_URL = shell.origin;
  }
  if (app === 'shell') {
    for (const key of ['VITE_PORTAL_URL', 'VITE_TEACHER_URL', 'VITE_ADMIN_URL']) {
      const remote = publicUrl(env, key);
      if (remote.pathname !== '/assets/remoteEntry.js' || remote.search || remote.hash) {
        throw new Error(`${key} must end with /assets/remoteEntry.js, not the remote homepage.`);
      }
      env[key] = remote.href;
    }
  }
  return env;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const app = process.argv[2];
    const env = deploymentEnv(app, process.env);
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const result = spawnSync('npm', ['run', 'build', `--workspace=@adaptive-history/${app}`], {
      cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32',
    });
    if (result.error) throw new Error('Could not start npm workspace build.');
    process.exitCode = result.status ?? 1;
  } catch (error) {
    console.error(`[Vercel configuration] ${error.message}`);
    process.exitCode = 1;
  }
}
