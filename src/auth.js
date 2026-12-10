import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { start, finished } from './runtime.js';

const config = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
const currentHome = join(config, 'ligong');
const previousHome = join(config, 'codex-ligong');
// The old and new commands can run side by side against the same credential store.
const dedicated = !existsSync(currentHome) && existsSync(previousHome) ? previousHome : currentHome;
const selection = join(dedicated, 'ligong-account.json');
const nativeHome = () => resolve(process.env.CODEX_HOME || join(homedir(), '.codex'));

function profile(home) {
  const path = resolve(home);
  return { home: path, dedicated: path === resolve(dedicated) };
}

export async function selected(override) {
  if (override) return profile(override);
  try {
    const setting = JSON.parse(await readFile(selection, 'utf8'));
    if (typeof setting.home !== 'string' || !setting.home) throw new Error('Invalid home in ' + selection);
    return profile(setting.home);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return profile(dedicated);
  }
}

async function remember(chosen) {
  await mkdir(dedicated, { recursive: true, mode: 0o700 });
  const temp = selection + '.' + randomUUID();
  await writeFile(temp, JSON.stringify({ home: chosen.home }) + '\n', { mode: 0o600 });
  await rename(temp, selection);
}

export async function status(chosen) {
  await mkdir(chosen.home, { recursive: true, mode: 0o700 });
  const child = start(chosen, ['login', 'status'], { cwd: chosen.home, stdio: ['ignore', 'pipe', 'pipe'] });
  let message = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { message += chunk; });
  const code = await finished(child);
  if (code && !/not logged in/i.test(message)) throw new Error(message.trim() || 'Cannot check Codex login.');
  return { ready: code === 0, message: message.trim() };
}

async function question(prompt, hidden = false) {
  const output = hidden ? new Writable({ write(chunk, encoding, done) { done(); } }) : process.stderr;
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const abort = new AbortController();
  rl.once('SIGINT', () => abort.abort());
  rl.once('close', () => abort.abort());
  try {
    process.stderr.write(prompt);
    return await rl.question('', { signal: abort.signal });
  } finally {
    rl.close();
    if (hidden) process.stderr.write('\n');
  }
}

export function terminal() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY);
}

export async function login(override, method) {
  let secret;
  if (!method && terminal()) {
    process.stderr.write('Codex login\n  1. Device code (default)\n  2. Web browser\n' +
      '  3. Use existing Codex login\n  4. OpenAI API key\n  5. Organization access token\n');
    const choice = (await question('Choose [1-5]: ')).trim() || '1';
    method = { 1: 'device-auth', 2: 'browser', 3: 'use-existing', 4: 'with-api-key', 5: 'with-access-token' }[choice];
    if (!method) throw new Error('Unknown login option.');
  }
  if (!method) throw new Error('Choose a login method; see ligong --help.');
  const chosen = method === 'use-existing' ? profile(override || nativeHome()) : profile(override || dedicated);
  await mkdir(chosen.home, { recursive: true, mode: 0o700 });
  if (method === 'use-existing') {
    if (!(await status(chosen)).ready) throw new Error('No saved Codex login in ' + chosen.home);
  } else {
    const needsSecret = ['with-api-key', 'with-access-token'].includes(method);
    if (needsSecret && process.stdin.isTTY) {
      secret = (await question('Enter credential (hidden): ', true)).trim();
      if (!secret) throw new Error('Empty credential.');
    }
    const args = method === 'browser' ? ['login'] : ['login', '--' + method];
    const child = start(chosen, args, { cwd: chosen.home, stdio: [secret ? 'pipe' : 'inherit', 'inherit', 'inherit'] });
    const done = finished(child);
    if (secret) {
      child.stdin.on('error', () => {});
      child.stdin.end(secret + '\n');
    }
    if (await done) throw new Error('Codex login did not complete.');
  }
  if (!override) await remember(chosen);
  return chosen;
}

export async function ensureLogin(override, interactive) {
  const chosen = await selected(override);
  if ((await status(chosen)).ready) return chosen;
  if (interactive) return login(override);
  throw new Error('Codex is not logged in. Run ligong login in a terminal.');
}
