import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'ligong-test-'));
after(() => rmSync(temp, { recursive: true, force: true }));
for (const item of ['bin', 'src', 'package.json']) cpSync(join(root, item), join(temp, item), { recursive: true });
const mock = join(temp, 'node_modules/@openai/codex/bin');
mkdirSync(mock, { recursive: true });
writeFileSync(join(mock, 'codex.js'), `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const home = process.env.CODEX_HOME;
const marker = path.join(home, 'fixture');
if (args.includes('login')) {
  if (args.includes('status')) {
    console.error(fs.existsSync(marker) ? 'Logged in' : 'Not logged in');
    process.exit(fs.existsSync(marker) ? 0 : 1);
  }
  fs.writeFileSync(marker, args.includes('--with-api-key') ? fs.readFileSync(0,'utf8') : 'fixture');
} else if (args.includes('exec')) {
  console.log(JSON.stringify({ args, home, input: process.stdin.isTTY ? '' : fs.readFileSync(0,'utf8') }));
  process.exit(Number(process.env.FIXTURE_EXIT || 0));
} else {
  const send = obj => console.log(JSON.stringify(obj));
  require('node:readline').createInterface({input:process.stdin}).on('line', line => {
    const {id, method, params} = JSON.parse(line);
    if (method === 'initialize') send({id, result:{}});
    if (method === 'thread/start') send({id, result:{thread:{id:'t'},model:params.model}});
    if (method === 'turn/start') {
      if (process.env.FIXTURE_TURN_FILE) fs.writeFileSync(process.env.FIXTURE_TURN_FILE, JSON.stringify(params));
      send({method:'item/completed',params:{threadId:'t',turnId:'u',item:{type:'agentMessage',phase:'final_answer',text:params.input[0].text}}});
      send({method:'item/completed',params:{threadId:'t',turnId:'u',item:{type:'agentMessage',phase:'commentary',text:'exclude'}}});
      send({id,result:{turn:{id:'u'}}});
      setTimeout(() => send({method:'turn/completed',params:{threadId:'t',turn:{id:'u',status:'completed'}}}),
        Number(process.env.FIXTURE_DELAY_MS || 0));
    }
  });
}
`);

function cli(env, args, input = '') {
  const result = spawnSync(process.execPath, [join(temp, 'bin/ligong.js'), ...args],
    { env: { ...process.env, ...env }, input, encoding: 'utf8', timeout: 10000 });
  assert.ifError(result.error);
  return result;
}

test('headless missing login returns an actionable error with no stdout', () => {
  const result = cli({ XDG_CONFIG_HOME: join(temp, 'new') }, ['ask', '--json', 'hello']);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /ligong login/);
});

test('stdin API-key login, independent account, workspace and exit code', () => {
  const env = { XDG_CONFIG_HOME: join(temp, 'own'), CODEX_HOME: join(temp,'unrelated'), FIXTURE_EXIT: '7' };
  assert.equal(cli(env, ['login', '--with-api-key'], 'fixture-only').status, 0);
  const result = cli(env, ['-C', temp, '--read-only', '--effort', 'high'], 'piped task');
  assert.equal(result.status, 7);
  const { args, home, input } = JSON.parse(result.stdout);
  assert.equal(home, join(env.XDG_CONFIG_HOME, 'ligong'));
  assert.equal(input, 'piped task');
  assert.equal(args[args.indexOf('--cd')+1], temp);
  assert.ok(args.includes('read-only'));
  assert.ok(args.includes('model_reasoning_effort="high"'));
});

test('existing login selection persists, explicit home remains per-invocation, and ask returns JSON', () => {
  const existing = join(temp, 'existing');
  mkdirSync(existing);
  writeFileSync(join(existing, 'fixture'), 'test');
  const env = { XDG_CONFIG_HOME: join(temp,'reuse'), CODEX_HOME: existing };
  assert.equal(cli(env, ['login', '--use-existing']).status, 0);
  assert.match(cli(env, ['status']).stdout, /existing/);
  assert.equal(cli(env, ['--codex-home', join(temp,'unconfigured'), 'status']).status, 1);
  const result = cli(env, ['ask', '--json', '--model', 'openai/sample'], 'text from stdin');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { text: 'text from stdin', model: 'sample' });
});

test('ask and run forward model-specific effort; default is omitted', () => {
  const home = join(temp, 'effort');
  mkdirSync(home);
  writeFileSync(join(home, 'fixture'), 'test');
  const env = { FIXTURE_TURN_FILE: join(home, 'turn.json') };
  for (const level of [undefined, 'default', 'max', 'ultra', 'new-model-level']) {
    const options = ['--codex-home', home, ...(level ? ['--effort', level] : [])];
    const expected = level === 'default' ? undefined : (level ?? 'low');
    const ask = cli(env, ['ask', ...options, 'test']);
    assert.equal(ask.status, 0, ask.stderr);
    assert.equal(JSON.parse(readFileSync(env.FIXTURE_TURN_FILE)).effort, expected);
    const run = cli(env, ['run', ...options, 'test']);
    assert.equal(run.status, 0, run.stderr);
    const overrides = JSON.parse(run.stdout).args.filter(arg => arg.startsWith('model_reasoning_effort='));
    assert.deepEqual(overrides, expected ? ['model_reasoning_effort=' + JSON.stringify(expected)] : []);
  }
});

test('ask waits for a slow turn to complete', () => {
  const home = join(temp, 'slow-turn');
  mkdirSync(home);
  writeFileSync(join(home, 'fixture'), 'test');
  // Accelerate timers in both the CLI and fixture. A 200-second turn takes 200 ms.
  const clock = join(home, 'clock.cjs');
  writeFileSync(clock, `const timer = global.setTimeout;
global.setTimeout = (fn, ms, ...args) => timer(fn, Math.ceil(ms / 1000), ...args);`);
  const env = { NODE_OPTIONS: '--require ' + JSON.stringify(clock), FIXTURE_DELAY_MS: '200000' };
  const result = cli(env, ['ask', '--codex-home', home, '--model', 'gpt-6.2-astra', '--effort', 'max',
    '--json', 'finished']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { text: 'finished', model: 'gpt-6.2-astra' });
});

test('renamed CLI reuses the previous dedicated login and native account selection', () => {
  const env = { XDG_CONFIG_HOME: join(temp, 'upgrade') };
  const old = join(env.XDG_CONFIG_HOME, 'codex-ligong');
  mkdirSync(old, { recursive: true });
  writeFileSync(join(old, 'fixture'), 'test');
  const run = cli(env, ['run', 'task']);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).home, old);
  const native = join(temp, 'native-upgrade');
  mkdirSync(native);
  writeFileSync(join(native, 'fixture'), 'test');
  writeFileSync(join(old, 'ligong-account.json'), JSON.stringify({ home: native }));
  assert.equal(JSON.parse(cli(env, ['run', 'task']).stdout).home, native);
});

test('first terminal task prompts, signs in, and executes the original task once', {
  skip: process.platform !== 'linux' || spawnSync('script', ['--version']).status !== 0,
  timeout: 10000,
}, async t => {
  const proc = spawn('script', ['-qefc', 'exec "$NODE_BIN" bin/ligong.js "original task"', '/dev/null'],
    { cwd: temp, env: { ...process.env, NODE_BIN: process.execPath, XDG_CONFIG_HOME: join(temp,'pty') } });
  t.after(() => { if (proc.exitCode === null) proc.kill(); });
  let output = '', sent = false;
  proc.stdout.on('data', data => {
    output += data;
    if (!sent && output.includes('Choose [1-5]')) {
      sent = true;
      proc.stdin.write('1\n');
    }
  });
  const code = await new Promise((res, rej) => { proc.on('error', rej); proc.on('close', res); });
  assert.equal(code, 0, output);
  assert.ok(sent);
  assert.equal(output.split('"original task"').length - 1, 1);
});
