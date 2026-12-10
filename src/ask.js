import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { start, finished } from './runtime.js';

export async function conversation(child, request, cwd) {
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const iterator = lines[Symbol.asyncIterator]();
  const pending = [];
  let requestId = 0;
  function send(message) { child.stdin.write(JSON.stringify(message) + '\n'); }
  async function read() {
    for (;;) {
      const line = await iterator.next();
      if (line.done) throw new Error('Codex closed the connection before completing the request.');
      const message = JSON.parse(line.value);
      if (!message.method || message.id === undefined) return message;
      send({ id: message.id, error: { code: -32601, message: 'Unsupported request' } });
    }
  }
  async function call(method, params) {
    const id = ++requestId;
    send({ id, method, params });
    for (;;) {
      const msg = await read();
      if (msg.id === id) {
        if (msg.error) throw new Error('Codex ' + method + ': ' + msg.error.message);
        return msg.result;
      }
      if (['item/completed', 'turn/completed'].includes(msg.method)) pending.push(msg);
    }
  }
  try {
    await call('initialize', { clientInfo: { name: 'codex_ligong', title: 'Codex Ligong', version: request.version },
      capabilities: { experimentalApi: true } });
    send({ method: 'initialized' });
    const thread = await call('thread/start', { model: request.model, allowProviderModelFallback: false,
      ephemeral: true, cwd, environments: [], sandbox: 'read-only', approvalPolicy: 'never',
      baseInstructions: 'Answer the text task directly, using only the supplied text. Do not use tools.' });
    const threadId = thread.thread.id;
    const params = { threadId, input: [{ type: 'text', text: request.prompt }] };
    if (request.effort !== 'default') params.effort = request.effort;
    const { turn } = await call('turn/start', params);
    let text = '';
    for (;;) {
      const msg = pending.shift() || await read();
      const data = msg.params;
      if (data?.threadId !== threadId) continue;
      if (msg.method === 'item/completed' && data.turnId === turn.id && data.item.type === 'agentMessage' &&
          (data.item.phase == null || data.item.phase === 'final_answer')) text = data.item.text;
      if (msg.method === 'turn/completed' && data.turn.id === turn.id) {
        if (data.turn.status !== 'completed') throw new Error(data.turn.error?.message || data.turn.status);
        if (!text.trim()) throw new Error('Codex returned no final answer.');
        return { text, model: thread.model };
      }
    }
  } finally { lines.close(); }
}

export async function ask(profile, request) {
  const cwd = await mkdtemp(join(tmpdir(), 'codex-ligong-'));
  try {
    const flags = ['--disable', 'shell_tool', '--disable', 'unified_exec', '--disable', 'apps',
      '--disable', 'image_generation', '--enable', 'skip_host_skill_discovery', '-c', 'web_search="disabled"'];
    const child = start(profile, [...flags, 'app-server'], { cwd, stdio: ['pipe', 'pipe', 'ignore'] });
    const ended = finished(child);
    child.stdin.on('error', () => {});
    let expired = false;
    const timeout = setTimeout(() => { expired = true; child.kill('SIGTERM'); }, 165_000);
    try {
      return await conversation(child, request, cwd);
    } catch (err) {
      if (expired) throw new Error('Codex response timed out.');
      throw err;
    } finally {
      clearTimeout(timeout);
      child.stdin.end();
      child.kill('SIGTERM');
      await ended;
    }
  } finally { await rm(cwd, { recursive: true, force: true }); }
}
