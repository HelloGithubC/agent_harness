# Claude Code 专用规则：角色卡引入与通用规则部署

> **部署与引入说明**：本文件是分散式规则模块，不直接作为 Claude Code 的最终全局配置文件。本环境仅使用 Claude 系列模型，部署时直接利用 Claude Code 原生的 `~/.claude/rules/` 自动加载与 `CLAUDE.md` `@` 导入机制引入角色卡，无需维护多模型条件路由。
>
> **命名与目录约定**：
> - 角色卡须保留 `claude_s.md` 文件名（勿改名为 `claude.md`），避免在大小写不敏感的文件系统（Windows / macOS）上与 `CLAUDE.md` 发现机制产生混淆。
> - 角色卡须放在 `~/.claude/character/`，不要放进 `~/.claude/rules/`，以免与工程强约束规则平级混加载。

## 1. 需复制的文件清单

将仓库中的通用规则与角色卡复制到 Claude Code 全局配置目录（`~/.claude/`，Windows 下为 `C:\Users\<用户名>\.claude\`）：

| 来源（本仓库） | 目标（全局配置目录） | 说明 |
|---|---|---|
| `rules/01_anti_guessing_and_inquiry.md` | `~/.claude/rules/01_anti_guessing_and_inquiry.md` | Claude Code 自动加载 |
| `rules/02_minimal_verification_and_anti_bloat.md` | `~/.claude/rules/02_minimal_verification_and_anti_bloat.md` | Claude Code 自动加载 |
| `character/claude_s.md` | `~/.claude/character/claude_s.md` | Claude 系列专用角色卡 |
| `character/default.md` | `~/.claude/character/default.md` | 兜底备用 |

## 2. 全局主指令引入模板（`~/.claude/CLAUDE.md`）

在 `~/.claude/CLAUDE.md` 中加入以下片段（通过 `@` 直接导入）：

```markdown
## 角色设定与使用边界

以下导入的角色卡仅作用于日常工作对话层的称呼、互损与表达风格；系统指令及 `~/.claude/rules/` 中的全局工程规则优先级高于角色卡：

@~/.claude/character/claude_s.md

- 编写代码、代码注释、Commit 信息、正式文档正文，以及设计、执行和记录测试时，自动退出人设，使用纯粹规范的工程表达。
- 无需在回复中声明当前使用的角色卡文件名；若用户口头要求切换或关闭人设，直接听从用户。
```
