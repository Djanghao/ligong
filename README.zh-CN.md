![ligong · 力工 — 工业机械臂放下一枚终端键帽](https://raw.githubusercontent.com/Djanghao/ligong/main/docs/cover.webp)

力工让终端、Agent 或桌面应用用一条命令派任务。要在项目里改代码、跑测试，用 `run`；要处理一段文字并取回结果，用 `ask`。当前执行后端是 Codex，npm 包已包含官方 Codex CLI。

[English](https://github.com/Djanghao/ligong/blob/main/README.md)

## 交给力工第一个任务

需要 Node.js 18.18 或更新版本，以及官方 Codex CLI 支持的平台。

```sh
npm install -g @djanghao/ligong
```

进入项目目录，直接告诉它要完成什么：

```sh
ligong "运行测试，修复失败的用例，再验证一遍"
```

首次在终端使用时会提示选择登录方式。授权完成后，力工会继续执行刚才的任务。后续调用复用同一份登录。

## 在 Gemini 里使用

装好 Ligong 并登录 Codex 后，在 Gemini CLI 中安装[英文版 Ligong skill](skills/ligong/SKILL.md)。

```sh
gemini skills install https://github.com/Djanghao/ligong.git --path skills/ligong
```

在 Gemini 里可以说「用 Ligong 审查这个项目如何处理取消请求，给出代码位置，保持文件只读」。Gemini 会按 skill 的指引发起只读审查。其他从 `~/.agents/skills/` 发现技能的客户端，也可以从仓库复制 `skills/ligong` 文件夹到该目录。

## 两种调用方式

| | 项目任务 · `run` | 文本请求 · `ask` |
| --- | --- | --- |
| 适合做什么 | 修复测试、检查代码、梳理项目 | 翻译选区、优化提示词、总结文字 |
| 工作范围 | 当前项目，或用 `-C` 指定的目录 | 临时目录下的独立会话 |
| 加上 `--json` | 逐行输出 Codex 事件（JSONL） | 返回一个含 `text` 和 `model` 的 JSON 对象 |

### 在项目里工作

```sh
ligong -C ./my-project --read-only "追踪一个请求从 HTTP 入口到数据库的过程"
ligong run --model gpt-6.2-sol --effort high "修复失败的集成测试"
ligong run --json < task.txt
```

默认命令是 `run`，由官方 `codex exec` 在临时会话中执行，允许写入工作目录。只读分析加 `--read-only`。默认使用 `gpt-6.2-sol` 和 `low` 推理强度；用 `--model` 选择账号可用的其他模型。

### 把文字结果交回脚本

```sh
printf '%s\n' '把「明天见」翻译成英文。' | ligong ask --json
```

返回示例：

```json
{"text":"See you tomorrow.","model":"gpt-6.2-sol"}
```

`ask` 可以从命令参数或标准输入读取提示词，省略 `--json` 即可直接获得正文。Toolbox 用这个接口把选中文字发给 Codex，再把 `text` 显示在弹窗里。两种模式遇到错误都会把原因写到标准错误，并返回非零退出码。

`ask` 和 `run` 都会把 `--effort` 传给 Codex。可以使用所选模型支持的任意档位，例如 `gpt-6.2-astra` 的 `max` 或 `ultra`。省略参数时沿用 `low`，传入 `--effort default` 时由 Codex 决定。`ask` 会等待模型完成，力工本身没有总时限。按 Ctrl+C 可以取消。

```sh
ligong ask --model gpt-6.2-astra --effort max --json < prompt.txt
```

## 登录与账号

| 想做什么 | 命令 |
| --- | --- |
| 交互选择登录方式 | `ligong login` |
| 在手机等其他设备上授权 | `ligong login --device-auth` |
| 用浏览器登录 | `ligong login --browser` |
| 复用本机已有的 Codex 登录 | `ligong login --use-existing` |
| 使用 OpenAI API Key | `printenv OPENAI_API_KEY \| ligong login --with-api-key` |
| 使用组织签发的 Codex Access Token | `printenv CODEX_ACCESS_TOKEN \| ligong login --with-access-token` |
| 查看当前账号目录和登录状态 | `ligong status` |

新安装的专用账号目录是 `~/.config/ligong`，遵循 `XDG_CONFIG_HOME`。从 `codex-ligong` 升级会沿用原来的 `~/.config/codex-ligong` 和已选账号，凭据由 Codex 管理并续期。`--use-existing` 会选用 `$CODEX_HOME` 或 `~/.codex` 中的原生登录。若只想为一次调用指定账号目录，传入 `--codex-home /path/to/profile`。ChatGPT 登录使用所选工作区的订阅额度，API Key 使用对应的 API 账号计费。

**用于 Agent 或 CI。** JSON 模式或输入输出被重定向时，缺少凭据会直接报错。调用方分配了伪终端时，可显式加 `--non-interactive` 获得同样的行为。
