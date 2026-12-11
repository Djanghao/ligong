---
name: ligong
description: Delegate a review, implementation, or self-contained text task to Codex through the ligong CLI. Use when the user asks Gemini, Antigravity, or another agent to hand work to Codex or get an independent Codex check.
---

# Delegate to Codex with Ligong

Use Ligong 0.2.1 or later. The calling agent owns the design and the final answer. Codex starts a fresh session, so give it the relevant context from the conversation, the question or change, and a way to tell when the task is complete. For repository work, include the working directory, relevant paths, and any interface decisions already made.

## Choose the model and command

Follow the user's explicit model and effort choice. Otherwise use these profiles for delegation.

| Task | Model | Effort |
| --- | --- | --- |
| Verify a design or research claim, trace a difficult bug, review a high-risk change, or implement a delicate fix | `gpt-6.2-astra` | `max` |
| Implement a specified change, update documentation, add tests, or review routine edits | `gpt-6.2-sol` | `xhigh` |

If the brief leaves a real choice between routine implementation and deep verification, ask which outcome the user wants. Pass the flags explicitly. The CLI itself defaults to `gpt-6.2-sol` with `low` effort.

Use **`run`** when Codex needs files, commands, or external sources. Pass `-C` with the intended workspace and `--non-interactive` in agent calls. Add `--read-only` for reviews. For a web-backed check, ask for source links and have Codex identify anything it could not verify with the search access available in that session.

```sh
ligong run --non-interactive --read-only -C "$PWD" \
  --model gpt-6.2-astra --effort max <<'TASK'
Trace what happens to the Codex child process when a user cancels a long
Ligong request. Cite the relevant functions and flag any untested path.
TASK
```

For an authorized edit, give Codex write access and a narrow acceptance check.

```sh
ligong run --non-interactive -C "$PWD" --model gpt-6.2-sol --effort xhigh \
  'Add a stdin example to the English quickstart. Verify its flags against the CLI help.'
```

Use **`ask`** when the supplied text contains everything Codex needs. It runs without repository or web access. Pass long input on stdin. With `--json`, `ask` returns one object with `text` and `model`. The same flag on `run` emits a stream of JSONL events.

```sh
ligong ask --non-interactive --model gpt-6.2-astra --effort max --json <<'TASK'
Review a worker that retries on every timeout, including after a write.
Identify one way it can duplicate a write and propose a test for that case.
TASK
```

## Collect the result

- If authentication fails, run `ligong status`. If sign-in is needed, direct the user to `ligong login` in their terminal.
- For a long job, keep its handle and use the host's completion notification when available. In Antigravity, use at least 600 seconds for `NotificationTimeoutSeconds` when that option is available. Elsewhere, wait on the original process. Report the result after it exits.
- For independent checks, two or three read-only jobs can run concurrently. Review a stable snapshot while other work continues. For concurrent writers, name each worker's allowed paths and the other writers in its brief. Exclude repository-wide resets or cleanup. Use separate Git worktrees when changes overlap.
- For a review, check the cited evidence. For an implementation, inspect the diff and test results before summarizing the outcome for the user.
