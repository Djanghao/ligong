![codex-ligong · 力工 — a workshop arm placing a terminal key](https://raw.githubusercontent.com/Djanghao/codex-ligong/main/docs/cover.webp)

Send Codex a task from your terminal, another agent, or a desktop app. Give it a repository to work in with `run`, or send it a piece of text with `ask`. The npm package includes the official Codex CLI.

[中文说明](https://github.com/Djanghao/codex-ligong/blob/main/README.zh-CN.md)

## Run your first task

Install with Node.js 18.18 or newer on a platform supported by the bundled Codex CLI.

```sh
npm install -g @djanghao/codex-ligong
```

From your project directory:

```sh
codex-ligong "Run the tests, fix the failures, and verify the changes"
```

On your first interactive run, choose a login method. Once you sign in, the task you entered continues. Later calls reuse the same login.

## Choose how to call Codex

| | Workspace task · `run` | Text request · `ask` |
| --- | --- | --- |
| Good for | Fixing a failing test, reviewing a repository | Translating a selection, rewriting a prompt |
| Working context | Current directory, or the path supplied with `-C` | A fresh thread in a temporary directory |
| With `--json` | One native Codex event per line (JSONL) | One JSON object containing `text` and `model` |

### Work in a repository

```sh
codex-ligong -C ./my-project --read-only "Trace a request from the HTTP handler to the database"
codex-ligong run --model gpt-6.2-sol --effort high "Fix the failing integration test"
codex-ligong run --json < task.txt
```

`run` is the default command. It starts an ephemeral `codex exec` session with workspace writes enabled. Add `--read-only` for analysis. The defaults are `gpt-6.2-sol` and `low` effort. Use `--model` to select a model available to your account.

### Get text back in a script

```sh
printf '%s\n' 'Translate 明天见 into English.' | codex-ligong ask --json
```

Example output:

```json
{"text":"See you tomorrow.","model":"gpt-6.2-sol"}
```

`ask` accepts a prompt argument or reads stdin. Omit `--json` to get just the answer. Text requests use a read-only Codex app-server thread with workspace environments disabled. Both commands report errors on stderr and exit with a nonzero status on failure.

## Sign in

| What you want to do | Command |
| --- | --- |
| Choose interactively | `codex-ligong login` |
| Sign in on another device | `codex-ligong login --device-auth` |
| Sign in using a browser | `codex-ligong login --browser` |
| Reuse the native Codex login | `codex-ligong login --use-existing` |
| Supply an OpenAI API key | `printenv OPENAI_API_KEY \| codex-ligong login --with-api-key` |
| Supply an organization-issued Codex access token | `printenv CODEX_ACCESS_TOKEN \| codex-ligong login --with-access-token` |
| Check the selected home and login status | `codex-ligong status` |

The dedicated account lives in `~/.config/codex-ligong` (or under `$XDG_CONFIG_HOME`). Codex manages the credentials and their renewal. `--use-existing` selects the native home at `$CODEX_HOME` or `~/.codex`. To select a home for a single command, pass `--codex-home /path/to/profile`. ChatGPT sign-in uses the selected workspace subscription. API key usage is billed to the corresponding API account.

**For agents and CI.** JSON mode and redirected input or output skip the sign-in prompt. If the agent allocates a pseudo-terminal, pass `--non-interactive` for the same behavior. A missing login returns a nonzero exit code and a message on stderr.

## Develop

```sh
npm ci
npm test
node bin/codex-ligong.js --help
```

Tests use a local Codex fixture. The terminal onboarding test uses the Linux `script` utility when available.
