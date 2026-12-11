![ligong · 力工 — a workshop arm placing a terminal key](https://raw.githubusercontent.com/Djanghao/ligong/main/docs/cover.webp)

Ligong lets your terminal, agent, or desktop app delegate a task with one command. Use `run` to work in a repository or `ask` to get a text response. The current backend is Codex, and the npm package includes the official Codex CLI.

[中文说明](https://github.com/Djanghao/ligong/blob/main/README.zh-CN.md)

## Run your first task

Install with Node.js 18.18 or newer on a platform supported by the bundled Codex CLI.

```sh
npm install -g @djanghao/ligong
```

From your project directory:

```sh
ligong "Run the tests, fix the failures, and verify the changes"
```

On your first interactive run, choose a login method. Once you sign in, the task you entered continues. Later calls reuse the same login.

## Use from Gemini

Install the [Ligong agent skill](skills/ligong/SKILL.md) in Gemini CLI after setting up the CLI and Codex login above.

```sh
gemini skills install https://github.com/Djanghao/ligong.git --path skills/ligong
```

In Gemini, try “Use Ligong to review how this project handles cancellation. Cite the relevant code and leave the files untouched.” The skill selects a read-only Codex run for this review. For other agents that discover skills in `~/.agents/skills/`, copy the `skills/ligong` folder there from a checkout.

## Choose how to call Codex

| | Workspace task · `run` | Text request · `ask` |
| --- | --- | --- |
| Good for | Fixing a failing test, reviewing a repository | Translating a selection, rewriting a prompt |
| Working context | Current directory, or the path supplied with `-C` | A fresh thread in a temporary directory |
| With `--json` | One native Codex event per line (JSONL) | One JSON object containing `text` and `model` |

### Work in a repository

```sh
ligong -C ./my-project --read-only "Trace a request from the HTTP handler to the database"
ligong run --model gpt-6.2-sol --effort high "Fix the failing integration test"
ligong run --json < task.txt
```

`run` is the default command. It starts an ephemeral `codex exec` session with workspace writes enabled. Add `--read-only` for analysis. The defaults are `gpt-6.2-sol` and `low` effort. Use `--model` to select a model available to your account.

### Get text back in a script

```sh
printf '%s\n' 'Translate 明天见 into English.' | ligong ask --json
```

Example output:

```json
{"text":"See you tomorrow.","model":"gpt-6.2-sol"}
```

`ask` accepts a prompt argument or reads stdin. Omit `--json` to get just the answer. Text requests use a read-only Codex app-server thread with workspace environments disabled. Both commands report errors on stderr and exit with a nonzero status on failure.

Both commands pass `--effort` to Codex. Use a level supported by your chosen model, such as `max` or `ultra` on `gpt-6.2-astra`. Omitting the flag selects `low`. Passing `--effort default` leaves the choice to Codex. Ligong waits for `ask` to finish without a time limit. Press Ctrl+C to cancel.

```sh
ligong ask --model gpt-6.2-astra --effort max --json < prompt.txt
```

## Sign in

| What you want to do | Command |
| --- | --- |
| Choose interactively | `ligong login` |
| Sign in on another device | `ligong login --device-auth` |
| Sign in using a browser | `ligong login --browser` |
| Reuse the native Codex login | `ligong login --use-existing` |
| Supply an OpenAI API key | `printenv OPENAI_API_KEY \| ligong login --with-api-key` |
| Supply an organization-issued Codex access token | `printenv CODEX_ACCESS_TOKEN \| ligong login --with-access-token` |
| Check the selected home and login status | `ligong status` |

Fresh installations use `~/.config/ligong` (or the equivalent under `$XDG_CONFIG_HOME`). Upgrades from `codex-ligong` reuse its existing profile and account selection in `~/.config/codex-ligong`. Codex manages the credentials and their renewal. `--use-existing` selects the native home at `$CODEX_HOME` or `~/.codex`. To select a home for a single command, pass `--codex-home /path/to/profile`. ChatGPT sign-in uses the selected workspace subscription. API key usage is billed to the corresponding API account.

**For agents and CI.** JSON mode and redirected input or output skip the sign-in prompt. If the agent allocates a pseudo-terminal, pass `--non-interactive` for the same behavior. A missing login returns a nonzero exit code and a message on stderr.

## Develop

```sh
npm ci
npm test
node bin/ligong.js --help
```

Tests use a local Codex fixture. The terminal onboarding test uses the Linux `script` utility when available.
