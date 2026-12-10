#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { text } from 'node:stream/consumers';
import { ensureLogin, login, selected, status, terminal } from '../src/auth.js';
import { ask } from '../src/ask.js';
import { start, finished, forwardSignals } from '../src/runtime.js';

const version = createRequire(import.meta.url)('../package.json').version;
const usage = `ligong [run] [options] [task]   Delegate a workspace task
ligong ask [options] [prompt]  Get a single text response
ligong login [method]          Select a Codex login
ligong status                  Show credential location and login status

-C, --cwd DIR        Workspace for run (default: current directory)
--read-only          Run without workspace writes
--model NAME         Model (default: gpt-6.2-sol)
--effort LEVEL       Model-supported level, e.g. low, medium, high, xhigh, max, ultra
                     Omit for low; use default for the model's default
--json               run: JSONL events; ask: {"text": "...", "model": "..."}
--codex-home DIR     Use a specific Codex profile for this invocation
--non-interactive    Return an error if login is required
--version            Show version

Login methods: --device-auth, --browser, --use-existing, --with-api-key,
--with-access-token. Pipe keys/tokens on stdin or enter them at a hidden prompt.
With no task argument, run and ask accept text on stdin.`;

async function main() {
  const bool = { type: 'boolean' };
  const str = { type: 'string' };
  const methods = ['device-auth', 'browser', 'use-existing', 'with-api-key', 'with-access-token'];
  const options = { help: { ...bool, short: 'h' }, version: bool, cwd: { ...str, short: 'C' },
    model: str, effort: str, 'codex-home': str, 'read-only': bool, json: bool, 'non-interactive': bool };
  for (const name of methods) options[name] = bool;
  const { values, positionals } = parseArgs({ options, allowPositionals: true });
  if (values.help) { console.log(usage); return 0; }
  if (values.version) { console.log(version); return 0; }
  const command = ['run', 'ask', 'login', 'status'].includes(positionals[0]) ? positionals.shift() : 'run';
  const chosenMethods = methods.filter(k => values[k]);
  if (chosenMethods.length > 1 || (chosenMethods.length && command !== 'login')) throw new Error('Choose one login method with the login command.');
  const override = values['codex-home'];
  if (command === 'status' || command === 'login') {
    if (positionals.length) throw new Error('Unexpected argument for ' + command);
    if (command === 'login') {
      const result = await login(override, chosenMethods[0]);
      console.error('Codex home: ' + result.home);
      return 0;
    }
    const profile = await selected(override);
    const account = await status(profile);
    console.log(account.message + '\nCodex home: ' + profile.home);
    return account.ready ? 0 : 1;
  }
  if (positionals.length > 1) throw new Error('Quote the entire task as one argument, or pipe it on stdin.');
  const prompt = positionals[0];
  if ((prompt === undefined && process.stdin.isTTY) || (prompt !== undefined && !prompt.trim())) throw new Error('Supply a task or pipe one on stdin.');
  const model = (values.model ?? 'gpt-6.2-sol').trim().replace(/^(openai|openai-codex)\//, '');
  const effort = (values.effort ?? 'low').trim();
  if (!model) throw new Error('Supply a non-empty model name.');
  if (!effort) throw new Error('Supply a non-empty reasoning effort.');
  if (command === 'ask' && (values.cwd || values['read-only'])) throw new Error('Workspace options apply to run only.');

  const profile = await ensureLogin(override, terminal() && !values.json && !values['non-interactive']);
  if (command === 'ask') {
    const input = prompt ?? await text(process.stdin);
    if (!input.trim()) throw new Error('The prompt is empty.');
    const reply = await ask(profile, { prompt: input, model, effort, version });
    console.log(values.json ? JSON.stringify(reply) : reply.text);
    return 0;
  }
  const args = ['exec', '--ephemeral', '--skip-git-repo-check', '--cd', resolve(values.cwd ?? '.'),
    '--sandbox', values['read-only'] ? 'read-only' : 'workspace-write', '--model', model];
  if (effort !== 'default') args.push('-c', 'model_reasoning_effort=' + JSON.stringify(effort));
  if (values.json) args.push('--json');
  return finished(start(profile, [...args, '--', prompt ?? '-'], { stdio: 'inherit' }));
}

forwardSignals();
try { process.exitCode = await main(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
