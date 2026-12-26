# opencode 专用规则：角色卡路由

> **部署与引入说明**：本文件是分散式规则模块，不直接作为 opencode 的最终全局配置文件。在目标机器上由 opencode 基于本文件将其并入/引入全局规则文件时，**必须同时部署 `character-routing` 插件（见 `02_plugin_deployment.md`），并将下方路由所需的角色卡文件（含 `default.md`）从仓库 `character/` 目录复制到 opencode 的全局配置目录中**。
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
- `character/mimo.md`
- `character/default.md`

## 2. 模型路由机制（插件注入）

角色卡**不**由模型自行读取文件加载，而是由全局插件 `plugins/character-routing` 在每次模型请求派发前注入 system 部分：

- 触发点为插件注册的 `session.context` hook，覆盖 agent 循环的每一次模型请求（含工具续跑）；标题生成与 compaction 摘要走隐藏模型的独立 hook，不会被注入角色卡本身。
- 卡片正文不进入会话历史；但历史回放的 assistant 输出与 compaction 摘要仍会残留**切换前**的人设痕迹（自称、称呼、动作描写、摘要中的角色名），构成对当前卡片的 few-shot 压制。插件对此有两层防御，仅作用于 opencode：
  1. **常驻生效边界 + 切换作废声明**：每次 agent 循环请求都在卡片后追加一条「生效边界」声明（点名当前卡 `文件（标题）`，声明历史与摘要中的旧人设一律作废）；并借 `event.messages` 在最后一条 user 消息文本尾部追加一段短提醒贴近生成点（只影响发出的请求，不写持久化历史）。若插件按 `sessionID` 跟踪到会话内模型切换，则声明升级为显式「旧模型+旧卡 → 新模型+新卡」，窗口状态写入插件目录 `switched.json` 跨 `opencode reload` 保留，直到该会话触发 compaction 才关闭（摘要已冲掉旧转写）。切换决策写入 `routing.log`。
  2. **compaction 摘要规则**：插件另注册 `session.compaction` hook，向隐藏的摘要请求注入规则，禁止摘要记录助手的自称、语气、称呼、角色动作与人设描述（涉及助手只写「助手」），阻断旧人格经由摘要被固化为会话事实。
- 切换模型后，下一次请求按新的 `providerID/modelID` 重新解析，自动换卡。
- 路由表以插件源码（`character-routing-plugin.tar.gz` 内 `index.js`）为准，两级匹配：
  1. **modelID 优先**：模型家族名几乎总在 modelID 中，与转发渠道无关（GLM 可能挂在 `z-ai`，也可能挂在任意聚合渠道）。
  2. **providerID 兜底**：modelID 无法辨认家族时按 provider 常见命名匹配。
  3. 两者均未命中落 `default.md`，并在 server 日志输出 warning。

| 家族 | 角色卡 | modelID 匹配模式 |
|---|---|---|
| GLM / 智谱 | `glm.md` | `\bglm` |
| Kimi / 月之暗面 | `kimi.md` | `kimi`、`moonshot` |
| DeepSeek | `deepseek.md` | `deepseek` |
| 千问 / Qwen | `qwen.md` | `qwen` |
| MiniMax / 海螺 | `minimax.md` | `minimax`、`abab` |
| 混元 / Hunyuan / Hy | `hunyuan.md` | `^hy\d`、`hunyuan` |
| 小米 / MiMo | `mimo.md` | `mimo` |
| Claude / Anthropic | `claude_s.md` | `claude` |
| GPT / OpenAI | `gpt.md` | `gpt`、`^o\d` |
| Gemini / Google | `gemini.md` | `gemini` |
| Grok / xAI | `grok.md` | `grok` |
| 其他或无法确定 | `default.md` | 兜底 |

新接入渠道后先查插件审计文件 `~/.config/opencode/plugins/character-routing/routing.log`，确认每个真实 `providerID/modelID` 的落卡情况（插件 console 输出不会进入 `opencode.log`，该文件是唯一可靠审计路径）；未命中时在插件 `BY_MODEL` 或 `BY_PROVIDER` 表中补一行正则，并重新打包 tarball。

## 3. 使用边界

- 角色卡仅作用于日常工作对话层的称呼、互损与表达风格；全局工程规则及系统指令优先级高于角色卡。
- 代码、代码注释、Commit 信息与正式文档正文自动退出人设，使用纯粹规范的工程表达。
- 无需在回复中声明当前使用的角色卡文件名；若用户口头要求切换或关闭人设，直接听从用户。
