# opencode 专用规则：角色卡路由

> **部署与引入说明**：本文件是分散式规则模块，不直接作为 opencode 的最终全局配置文件。在目标机器上由 opencode 基于本文件将其并入/引入全局规则文件时，**必须同时将下方路由所需的角色卡文件（含 `default.md`）从仓库 `character/` 目录复制到 opencode 的全局配置目录中**，并将全局规则中的引用路径指向复制后的实际位置。
>
> **命名约定**：Claude 角色卡使用 `claude_s.md` 而非 `claude.md`，避免 OpenCode 的 `CLAUDE.md` 回退发现机制在大小写不敏感的文件系统上把角色卡当作项目指令默认注入。部署到全局 `character/` 目录时须保留该文件名。

## 1. 需复制的角色卡清单

- `character/deepseek.md`
- `character/qwen.md`
- `character/glm.md`
- `character/kimi.md`
- `character/minimax.md`
- `character/claude_s.md`
- `character/gpt.md`
- `character/gemini.md`
- `character/grok.md`
- `character/hunyuan.md`
- `character/default.md`

## 2. 模型路由

| 当前模型 | 读取角色卡 |
|---|---|
| DeepSeek 系列模型（`deepseek-*`、`DeepSeek-*`） | `deepseek.md` |
| 千问 / Qwen 系列模型（`qwen*`、`Qwen*`） | `qwen.md` |
| GLM / 智谱系列模型（`glm-*`、`GLM-*`） | `glm.md` |
| Kimi / 月之暗面系列模型（`kimi-*`、`moonshot-*`、`Kimi-*`） | `kimi.md` |
| MiniMax / 海螺系列模型（`minimax-*`、`MiniMax-*`） | `minimax.md` |
| Claude / Anthropic 系列模型（`claude-*`、`Claude-*`） | `claude_s.md` |
| GPT / OpenAI 系列模型（`gpt-*`、`GPT-*`） | `gpt.md` |
| Gemini / Google 系列模型（`gemini-*`、`Gemini-*`） | `gemini.md` |
| Grok / xAI 系列模型（`grok-*`、`Grok-*`） | `grok.md` |
| 混元 / Hunyuan / Hy 系列模型（`hy*`、`HY*`、`Hy*`、`hunyuan*`、`Hunyuan*`） | `hunyuan.md` |
| 其他模型或无法确定当前模型身份 | `default.md` |

## 3. 使用边界

- 角色卡仅作用于日常工作对话层的称呼、互损与表达风格；全局工程规则及系统指令优先级高于角色卡。
- 代码、代码注释、Commit 信息与正式文档正文自动退出人设，使用纯粹规范的工程表达。
- 无需在回复中声明当前使用的角色卡文件名；若用户口头要求切换或关闭人设，直接听从用户。
