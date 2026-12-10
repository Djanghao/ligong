import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { constants } from 'node:os';

const require = createRequire(import.meta.url);
const children = new Set();

export function forwardSignals() {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.once(signal, () => {
      for (const child of children) child.kill(signal);
      process.exit(128 + constants.signals[signal]);
    });
  }
}

export function start(profile, args, options = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if ((key.startsWith('CODEX_') && key !== 'CODEX_CA_CERTIFICATE') ||
        ['OPENAI_API_KEY', 'OPENAI_BASE_URL', 'CHATGPT_BASE_URL'].includes(key)) delete env[key];
  }
  env.CODEX_HOME = profile.home;
  const flags = profile.dedicated ? ['-c', 'cli_auth_credentials_store="file"'] : [];
  const child = spawn(process.execPath, [require.resolve('@openai/codex/bin/codex.js'), ...flags, ...args],
    { env, ...options });
  children.add(child);
  child.once('close', () => children.delete(child));
  return child;
}

export function finished(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve(code ?? (128 + (constants.signals[signal] ?? 0))));
  });
}
