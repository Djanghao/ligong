![力工封面](https://raw.githubusercontent.com/Djanghao/ligong/main/docs/cover.webp)

# 力工 Ligong

“力工”原指靠体力劳动谋生的工人。中文网上说一个人是“力工”，是说他平时拼命攒钱，连顿好的都舍不得吃，到了买房成家的时候，却把多年的积蓄全押了进去。

你得满足所有人的期待，可你过得开不开心，好像从来没人问过。人人都有权追求自己的幸福，你也一样。

**别做力工，让 Codex 做你的力工。**

本工具是 Codex 的命令行封装，让你从终端、脚本或其他 Agent 调用它来改代码、跑测试或处理文本。

[English](./README.md) · [npm](https://www.npmjs.com/package/@djanghao/ligong)

## 安装，交给力工第一个任务

需要 Node.js 18.18 或更高版本，以及官方 Codex CLI 支持的平台。npm 包已包含 Codex CLI。

```sh
npm install -g @djanghao/ligong
```

然后在项目目录里交给它一个任务。

```sh
ligong "跑一遍测试，找出失败的原因，修好后再跑一遍。"
```

第一次在终端里运行时，Ligong 会提示你选择登录方式。登录后会接着做刚才的任务，以后也会沿用这次登录。

## 在终端或脚本里调用

| 你要做的事 | 命令 | 加上 `--json` 后的输出 |
| --- | --- | --- |
| 读项目文件、改代码、跑测试 | `ligong run`，也可以简写成 `ligong` | 每行一个 Codex 事件（JSONL） |
| 翻译、改写或总结给定的文字 | `ligong ask` | 一个包含 `text` 和 `model` 的 JSON 对象 |

### 在项目里工作

`run` 通过 `codex exec` 启动临时会话，默认在当前目录工作，可以修改项目文件。用 `-C` 指定其他项目，只想读代码时加 `--read-only`。

```sh
ligong -C ./my-project --read-only "追踪一个请求从 HTTP 入口到数据库的过程。"
ligong run --model gpt-6.2-sol --effort high "修复失败的集成测试。"
ligong run --json < task.txt
```

### 把文字结果交回脚本

`ask` 在临时目录里开启独立的只读会话，只处理你提供的文字。可以把提示词作为参数传入，也可以通过标准输入传入。默认输出回答正文。

```sh
printf '%s\n' '把「明天见」翻译成英文。' | ligong ask --json
```

示例输出

```json
{"text":"See you tomorrow.","model":"gpt-6.2-sol"}
```

例如，桌面应用 Toolbox 就是这样把选中的文字发给 Codex，再把返回的 `text` 显示在弹窗里。

### 选择模型和推理强度

`run` 和 `ask` 默认使用 `gpt-6.2-sol`，推理强度为 `low`。用 `--model` 选择账号可用的模型，用 `--effort` 选择该模型支持的档位。传入 `--effort default` 会让 Codex 自己选择。例如，`gpt-6.2-astra` 支持 `max` 和 `ultra`。下面用 `max` 处理文件里的提示词。

```sh
ligong ask --model gpt-6.2-astra --effort max --json < prompt.txt
```

Ligong 会一直等到 `ask` 完成。要中途取消，按 Ctrl+C。

## 登录与账号

| 想做什么 | 命令 |
| --- | --- |
| 交互选择登录方式 | `ligong login` |
| 在另一台设备上授权 | `ligong login --device-auth` |
| 用浏览器登录 | `ligong login --browser` |
| 复用本机已有的 Codex 登录 | `ligong login --use-existing` |
| 使用 OpenAI API key | `printenv OPENAI_API_KEY \| ligong login --with-api-key` |
| 使用组织签发的 Codex access token | `printenv CODEX_ACCESS_TOKEN \| ligong login --with-access-token` |
| 查看当前账号目录和登录状态 | `ligong status` |

新安装使用 `~/.config/ligong`。如果设置了 `XDG_CONFIG_HOME`，则使用该目录下的 `ligong`。从 `codex-ligong` 升级会沿用原来的账号选择和配置目录，通常是 `~/.config/codex-ligong`。凭据由 Codex 管理和续期。

`--use-existing` 使用 `$CODEX_HOME` 或 `~/.codex` 里的登录。要为单次调用指定账号目录，传入 `--codex-home /path/to/profile`。使用 ChatGPT 登录时消耗所选工作区的订阅额度，使用 API key 时按对应的 API 账号计费。

**在 Agent 或 CI 里运行时**，JSON 模式、重定向输入或重定向输出都会跳过登录提示。调用方分配了伪终端时，可以显式加 `--non-interactive`。缺少登录凭据时，命令会直接报错退出。`run` 和 `ask` 遇到错误都会把原因写到标准错误，并返回非零退出码。

## 从其他 Agent 调用 Ligong

能运行 shell 命令的 Agent 都可以调用 `ligong`。Codex 每次会开启新会话，派任务时记得带上项目目录、相关上下文，以及怎样算完成。只读审查可以这样派：

```sh
ligong run --non-interactive --read-only -C "$PWD" "查一下取消请求时后台进程会怎样，给出相关代码的位置。"
```

仓库里还提供了 [Ligong skill](https://github.com/Djanghao/ligong/blob/main/skills/ligong/SKILL.md)。Gemini CLI 用户可以用下面的命令安装。其他从 `~/.agents/skills/` 加载 skill 的工具，可以把仓库里的 `skills/ligong` 目录复制到那里。

```sh
gemini skills install https://github.com/Djanghao/ligong.git --path skills/ligong
```

## 本地开发

下面的命令在仓库根目录运行。

```sh
npm ci
npm test
node bin/ligong.js --help
```

测试使用本地模拟的 Codex。交互登录测试会在系统提供 Linux `script` 命令时使用它。
