# opencode 专用规则：子代理配置与部署

> **部署与引入说明**：本文件对应 `agent/opencode/opencode.json` 中的 `agents` 段，内容基于本机 `~/.config/opencode/opencode.jsonc` 同步整理，不包含账号、凭据或机器专属 provider 设置。目标机器部署时，将 `agents` 段合并进全局配置文件（与 `02_plugin_deployment.md` 的 `plugins` 配置一起落地），保留目标机器已有的其他配置项。

## 1. 子代理清单

| 代理名 | 模型 | 模式 | 用途 |
|---|---|---|---|
| `general` | `opencode-go/deepseek-v4.1-flash` | 内置 `general` 的模型覆盖 | 通用执行类子代理 |
| `explore` | `opencode-go/deepseek-v4.1-flash` | 内置 `explore` 的模型覆盖 | 代码库检索与探索 |
| `kimi-k3.2-flash` | `opencode-go/kimi-k3.2-flash` | `subagent` | 多模态、1M 上下文，适合日常检索、多步调研与读码汇报 |
| `minimax-m3.1-flash` | `opencode-go/minimax-m3.1-flash` | `subagent` | 1M 上下文、可调思考深度，适合长文档分析与批量检索 |
| `qwen3.8-flash` | `opencode-go/qwen3.8-flash` | `subagent` | 视觉与文档理解见长，适合看图、读 PDF、批量搜索 |
| `glm-5.3-flash` | `opencode-go/glm-5.3-flash` | `subagent` | 高效编码与长上下文代理任务，适合轻量查询与快速验证 |
| `mimo-v2.6-flash` | `opencode-go/mimo-v2.6-flash` | `subagent` | 多模态省额度型，适合大批量并行搜索与自动化长上下文任务 |
| `hy4-flash` | `opencode-go/hy4-flash` | `subagent` | Go 目录中最省额度的 Flash，适合高频小查询与图片理解 |

六个备用快速子代理均为只读调研型，统一 `system` 指令：`负责检索、读码与多步调研，把结论按要点汇报给主代理。不要编辑文件。`

## 2. 部署步骤

1. 备份目标机器的全局配置（`~/.config/opencode/opencode.json` 或 `opencode.jsonc`，Windows 下为 `C:\Users\<用户名>\.config\opencode\`）。
2. 将 `agent/opencode/opencode.json` 的 `plugins` 与 `agents` 合并到目标配置：同名键覆盖，其他键（如 `shell`、`provider`、`providers`、`disabled_providers`）原样保留；不要手写 `providers` 块覆盖插件注册的 provider。
3. 执行 `opencode reload` 重载配置；必要时用 `opencode service restart` 重启后台服务。
4. 在新会话中确认 `general`、`explore` 与六个备用快速子代理可被选择，且模型 ID 在当前订阅下可用。

## 3. 维护约定

- 本仓库只保存子代理配置片段，不自动部署到用户配置目录，也不保存 API key 或登录凭据。
- 增删子代理或调整模型时，同步修改 `agent/opencode/opencode.json` 与本文件的清单，并保持全局配置一致。
- 模型 ID 依赖 `commandcode`（`opencode-cmd-provider`）订阅可用性；订阅目录变化时需同步核对各 `model` 字段。
