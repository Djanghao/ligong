# codex-ligong

Give Codex a task from any shell-capable agent, script, or desktop app. Use `run` to work in a project or `ask` to get a text response. Includes the official Codex CLI as an npm dependency.

[中文说明](README.zh-CN.md)

## Install and run

Requires Node.js 18.18 or newer and a platform supported by the bundled Codex CLI.

```sh
npm install -g @djanghao/codex-ligong
codex-ligong "Run the tests, fix the failures, and verify the changes"
```

On the first interactive task, choose a login method and complete the official Codex sign-in. The original task continues after successful login. Subsequent calls reuse the selected credentials.

## Workspace tasks

```sh
codex-ligong -C ./my-project --read-only "Explain how a request reaches the database"
codex-ligong run --model gpt-6.2-sol --effort high "Fix the failing integration test"
codex-ligong run --json < task.txt
```

Workspace tasks use `codex exec` in a fresh ephemeral session. The current directory is the default workspace. The default sandbox allows workspace writes. Use `--read-only` for analysis. Exit codes come from Codex, and `--json` sends native JSONL events to stdout. The default model and reasoning effort are `gpt-6.2-sol` and `low`. Select a model available to your account with `--model`.

## Text requests

```sh
printf '%s\n' 'Translate 明天见 into English.' | codex-ligong ask --json
```

`ask` starts an ephemeral Codex app-server thread in a temporary directory, with a read-only sandbox and workspace environments disabled. It reads the prompt from an argument or stdin. The default output is the final text. JSON mode returns a single object such as `{"text":"See you tomorrow.","model":"gpt-6.2-sol"}`. Diagnostics go to stderr and failures return a nonzero exit code.

## Authentication

| Command | Action |
|---|---|
| `codex-ligong login` | Choose an authentication method in a terminal |
| `codex-ligong login --device-auth` | Sign in with ChatGPT using a device code |
| `codex-ligong login --browser` | Open the official browser sign-in flow |
| `codex-ligong login --use-existing` | Select the native Codex login in `$CODEX_HOME` or `~/.codex` |
| `printenv OPENAI_API_KEY \| codex-ligong login --with-api-key` | Supply an OpenAI API key on stdin |
| `printenv CODEX_ACCESS_TOKEN \| codex-ligong login --with-access-token` | Supply an organization-issued Codex access token on stdin |
| `codex-ligong status` | Show the active home and native Codex login status |
| `codex-ligong --codex-home /path/to/profile "task"` | Use a specific Codex home for one invocation |

The default dedicated home is `~/.config/codex-ligong`, or `$XDG_CONFIG_HOME/codex-ligong`. Existing Toolbox users keep their dedicated login. Codex stores and refreshes credentials. Choosing an existing login records its directory, so clients use the original credential store. Personal ChatGPT sign-in uses the selected workspace subscription. API key usage is billed to the corresponding API account.

JSON mode, redirected input/output, and `--non-interactive` skip the first-run prompt. A missing login produces a nonzero exit code with instructions on stderr. For workers attached to a pseudo-terminal, explicitly pass `--non-interactive`.

## Develop

```sh
npm ci
npm test
node bin/codex-ligong.js --help
```

Tests use a local Codex fixture. The terminal onboarding test uses the Linux `script` utility when available.
