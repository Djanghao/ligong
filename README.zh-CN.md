# codex-ligong

从终端、Gemini、Codex、Toolbox 或其他能执行 Shell 命令的程序，把任务交给 Codex。npm 包附带官方 Codex CLI，运行需要 Node.js 18.18 或更新版本以及 Codex 支持的平台。

```sh
npm install -g @djanghao/codex-ligong
codex-ligong "运行当前项目的测试，修复失败项并验证"
```

首次在交互终端派任务时选择登录方式。授权成功后，力工会继续执行原任务。你也可以先运行 `codex-ligong login` 登录，或用 `codex-ligong status` 查看当前认证方式和目录。

## 项目任务和文本请求

```sh
codex-ligong -C ./my-project --read-only "梳理这个项目的启动流程"
codex-ligong --model gpt-6.2-sol --effort high "检查并修复并发问题"
printf '%s\n' '把「明天见」翻译成英文' | codex-ligong ask --json
```

默认任务通过官方 `codex exec` 在当前项目运行，允许写入工作目录。指定 `--read-only` 可做只读分析。默认模型为 `gpt-6.2-sol`，推理强度为 `low`。用 `--model` 选择账号可用的模型。

`run --json` 逐行输出 Codex 事件。`ask` 在临时目录的临时会话里处理输入文字；`ask --json` 返回一个含 `text` 和 `model` 的 JSON 对象。失败时，命令返回非零退出码并向标准错误输出原因。两个模式都接受标准输入。

## 登录

设备码使用 `login --device-auth`，浏览器使用 `login --browser`。选择 `login --use-existing` 可以复用官方 Codex 在 `$CODEX_HOME` 或 `~/.codex` 的已有登录。也可用 `--codex-home /path/to/profile` 仅为当次调用指定账号目录。

```sh
printenv OPENAI_API_KEY | codex-ligong login --with-api-key
printenv CODEX_ACCESS_TOKEN | codex-ligong login --with-access-token
```

默认力工专用账号目录为 `~/.config/codex-ligong`，遵循 `XDG_CONFIG_HOME`。Toolbox 原有的独立登录可直接复用。凭据由官方 Codex 保存并管理续期。ChatGPT 登录使用所选工作区的订阅额度，API Key 使用对应的 API 账号计费。

Toolbox 使用 `ask --json`。JSON 模式、重定向输入输出和 `--non-interactive` 都会在缺少凭据时立即报错，提示在终端运行 `codex-ligong login`。Agent 如果分配了伪终端，可显式加 `--non-interactive`。
