![Ligong cover](https://raw.githubusercontent.com/Djanghao/ligong/main/docs/cover.webp)

# Ligong 力工

In Chinese, *lìgōng* (力工) originally meant a manual laborer. You spend years saving, talk yourself out of even a nice meal, then put everything you’ve saved into buying a home, getting married, and having children.

Everyone has an idea of the life you should lead. Somewhere along the way, they forgot to ask if it’s the life you want. You have as much right as anyone else to pursue your own happiness.

**Don’t be a ligong. Let Codex be your ligong.**

Ligong is a command-line wrapper for Codex. Use it from a terminal, a script, or another agent to edit code, run tests, or process text.

[中文说明](./README.zh-CN.md) · [npm](https://www.npmjs.com/package/@djanghao/ligong)

## Install and run your first task

Ligong requires Node.js 18.18 or later on a platform supported by the official Codex CLI. The npm package includes the Codex CLI.

```sh
npm install -g @djanghao/ligong
```

Give Ligong a task from your project directory.

```sh
ligong "Run the tests, find out why they're failing, fix the problem, and rerun them."
```

On your first interactive run, Ligong asks how you want to sign in. Once you’re signed in, it picks up the task you just gave it. Later runs reuse the same login.

## Use Ligong from a terminal or script

| What you need | Command | Output with `--json` |
| --- | --- | --- |
| Read project files, change code, or run tests | `ligong run`, or just `ligong` | One Codex event per line (JSONL) |
| Translate, rewrite, or summarize text you supply | `ligong ask` | One JSON object with `text` and `model` |

### Work in a repository

`run` starts an ephemeral `codex exec` session in the current directory with permission to edit workspace files. Use `-C` to select another directory or `--read-only` for a review.

```sh
ligong -C ./my-project --read-only "Trace a request from the HTTP handler to the database."
ligong run --model gpt-6.2-sol --effort high "Fix the failing integration test."
ligong run --json < task.txt
```

### Get text back in a script

`ask` starts a fresh, read-only session in a temporary directory and works from the text you give it. Pass the prompt as an argument or pipe it through stdin. By default, the command prints the answer as plain text.

```sh
printf '%s\n' 'Translate 明天见 into English.' | ligong ask --json
```

Example output

```json
{"text":"See you tomorrow.","model":"gpt-6.2-sol"}
```

For example, the Toolbox desktop app sends selected text this way and displays the returned `text` in a popup.

### Choose a model and reasoning effort

Both commands default to `gpt-6.2-sol` with `low` reasoning effort. Use `--model` to pick a model available to your account and `--effort` to choose a level it supports. Pass `--effort default` to let Codex choose. For example, `gpt-6.2-astra` supports `max` and `ultra`. This command uses `max` for a prompt read from a file.

```sh
ligong ask --model gpt-6.2-astra --effort max --json < prompt.txt
```

Ligong waits for `ask` to finish without imposing a time limit. Press Ctrl+C to cancel.

## Sign in and manage accounts

| What you want to do | Command |
| --- | --- |
| Choose a login method interactively | `ligong login` |
| Authorize on another device | `ligong login --device-auth` |
| Sign in with a browser | `ligong login --browser` |
| Reuse your existing Codex login | `ligong login --use-existing` |
| Use an OpenAI API key | `printenv OPENAI_API_KEY \| ligong login --with-api-key` |
| Use an organization-issued Codex access token | `printenv CODEX_ACCESS_TOKEN \| ligong login --with-access-token` |
| Check the active profile directory and login status | `ligong status` |

Fresh installs use `~/.config/ligong`, or `$XDG_CONFIG_HOME/ligong` if set. Upgrades from `codex-ligong` keep the existing account selection and profile directory, usually `~/.config/codex-ligong`. Codex manages and renews the credentials.

`--use-existing` selects the login in `$CODEX_HOME` or `~/.codex`. To use a specific profile for one command, pass `--codex-home /path/to/profile`. ChatGPT sign-in uses the selected workspace’s subscription. API key usage is billed to the corresponding API account.

**For agents and CI**, JSON mode and redirected input or output skip the sign-in prompt. If the caller allocates a pseudo-terminal, pass `--non-interactive` explicitly. If login is required, the command exits with an error. Both `run` and `ask` report errors on stderr and return a nonzero exit code on failure.

## Call Ligong from another agent

Any agent that can run a shell command can call `ligong`. Codex starts a fresh session each time, so pass the working directory, the context it needs, and what you want back. For a read-only review, the agent could run this command.

```sh
ligong run --non-interactive --read-only -C "$PWD" "Trace what happens to the background process when a request is canceled. Point me to the relevant code."
```

The repository also includes a [Ligong skill](https://github.com/Djanghao/ligong/blob/main/skills/ligong/SKILL.md). To install it in Gemini CLI, run the command below. For tools that load skills from `~/.agents/skills/`, copy the repository’s `skills/ligong` directory there.

```sh
gemini skills install https://github.com/Djanghao/ligong.git --path skills/ligong
```

## Local development

Run these commands from the repository root.

```sh
npm ci
npm test
node bin/ligong.js --help
```

The tests use a local Codex fixture. The interactive sign-in test uses the Linux `script` utility when available.
