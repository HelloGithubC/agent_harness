# Antigravity 专用规则：默认子代理模型

> **部署与引入说明**：本模块用于将 Antigravity 的默认子代理模型设定为 `Gemini Hydrogen (High)`，采用「全局规则 + `PreToolUse` Hook 兜底」双层机制。目标机器部署时，直接将同目录下的 `subagent-model-policy/` 插件目录复制到 `~/.gemini/config/plugins/subagent-model-policy/` 即可生效（无需手动修改 `config.json`）。

## 1. 部署目标

| 来源（本仓库） | 目标（全局配置目录） |
|---|---|
| `agent/Antigravity/subagent-model-policy/` | `~/.gemini/config/plugins/subagent-model-policy/` |

Windows 下 `~/.gemini/config/plugins/subagent-model-policy/` 对应 `C:\Users\<用户名>\.gemini\config\plugins\subagent-model-policy\`。

## 2. 插件组成与行为

- `plugin.json`：插件清单，默认启用，Antigravity 会自动发现并加载。
- `rules/AGENTS.md`：全局规则，要求主代理调用 `invoke_subagent` 时默认显式传入 `Model: "Gemini Hydrogen (High)"`；仅当用户在当前任务中明确指定其他模型时允许覆盖。
- `hooks.json` 与 `hooks/default_subagent_model.mjs`：`PreToolUse` Hook（匹配 `invoke_subagent|start_subagent`），依赖 `node`。当 `Model` 缺省、为空或为 `"inherit"` 时，自动通过 `overwrite` 补写为 `"Gemini Hydrogen (High)"`；当已显式传入其他模型时原样放行。

## 3. 部署步骤

在目标机器（PowerShell 7）执行：

```powershell
$dst = Join-Path $HOME '.gemini\config\plugins\subagent-model-policy'
New-Item -ItemType Directory -Path $dst -Force | Out-Null
Copy-Item -Path 'D:\agent_harness\agent\Antigravity\subagent-model-policy\*' -Destination $dst -Recurse -Force
```

在 Linux / macOS 执行：

```bash
mkdir -p ~/.gemini/config/plugins/subagent-model-policy
cp -R agent/Antigravity/subagent-model-policy/. ~/.gemini/config/plugins/subagent-model-policy/
```

部署完成后，新开启的 Antigravity 会话（或下一轮对话）会自动加载该插件。如需临时停用，可在插件管理界面关闭或执行 `agy plugin disable subagent-model-policy`。
