# Antigravity 专用规则：子代理策略与默认模型

> **部署与引入说明**：本模块用于规范 Antigravity 主代理的子代理委派策略、子代理脱壳边界，并将默认子代理及 `/swarm` worker 模型设定为 `Gemini Hydrogen (High)`，采用「全局规则 + `PreToolUse` Hook 兜底」双层机制。目标机器部署时，直接将同目录下的 `subagent-model-policy/` 插件目录复制到 `~/.gemini/config/plugins/subagent-model-policy/` 即可生效（无需手动修改 `config.json`）。

## 1. 部署目标

| 来源（本仓库） | 目标（全局配置目录） |
|---|---|
| `agent/Antigravity/subagent-model-policy/` | `~/.gemini/config/plugins/subagent-model-policy/` |

Windows 下 `~/.gemini/config/plugins/subagent-model-policy/` 对应 `C:\Users\<用户名>\.gemini\config\plugins\subagent-model-policy\`。

## 2. 插件组成与行为

- `plugin.json`：插件清单，默认启用，Antigravity 会自动发现并加载。
- `rules/AGENTS.md`：全局规则，包含三部分约定：
  - **默认模型**：要求主代理调用 `invoke_subagent` 或 `swarm`（`action: "add"`）时默认显式传入 `Gemini Hydrogen (High)`；仅当用户在当前任务中明确指定其他模型时允许覆盖。
  - **主代理统筹与委派策略**：主代理负责规划拆解、审核整合与最终交付，对边界清晰、可并行或上下文较重的子任务主动委派，避免为委派而委派，并在并发写操作时按需隔离工作区。
  - **子代理行为与脱壳边界**：子代理仅面向主代理执行子任务，退出角色卡人设（不加载 `character-*` 技能），保持客观精炼的工程汇报并遵守反盲猜与轻量按需验证原则。
- `hooks.json` 与 `hooks/default_subagent_model.mjs`：`PreToolUse` Hook（匹配 `invoke_subagent|start_subagent|swarm`），依赖 `node`。
  - 对 `invoke_subagent` / `start_subagent`：当 `Model` 缺省、为空或为 `"inherit"` 时，自动通过 `overwrite` 补写为 `"Gemini Hydrogen (High)"`；已显式传入其他模型时原样放行。
  - 对 `swarm`：仅当 `action` 为 `"add"` 且 `model` 缺省、为空或为 `"inherit"` 时，自动通过 `overwrite` 补写为 `"Gemini Hydrogen (High)"`；其他 `action`（如 `status`、`models`、`model`、`kill`、`title`）或已显式指定模型时均原样放行。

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
