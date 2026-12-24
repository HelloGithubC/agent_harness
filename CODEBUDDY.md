# CODEBUDDY.md

本文件仅面向在本仓库工作的 **CodeBuddy（IDE / Code CLI）与 WorkBuddy 桌面端**，规定这两个工具专属的 `.workbuddy` 禁令与记忆/留存位置；面向所有 AI Agent 的通用仓库规则见根目录 `AGENTS.md`。

## 一、硬性禁令：禁止在项目内写入 .workbuddy

- ❌ **禁止在本仓库内创建 `.workbuddy/` 目录**，也禁止在其中写入任何内容（`memory/`、日志、缓存、快照等）。
- ❌ **禁止执行「工作区记忆」类操作**：即使工具说明要求把当日总结追加到 `<项目根>/.workbuddy/memory/YYYY-MM-DD.md`，在本项目中**一律跳过**。
- ❌ 禁止为「留痕」在本仓库新建任何临时文件、状态文件或工具缓存目录。

判定规则：只要目标路径位于本仓库内且以 `.workbuddy/` 开头，就不写。

## 二、需要记忆或留存时写到哪里

| 需求 | 正确位置 |
|---|---|
| 全局规则（跨项目生效） | `~/.workbuddy/rules/*.md`（带 frontmatter，`alwaysApply: true`） |
| 角色卡 | `~/.workbuddy/character/*.md` |
| 临时中间产物、实验输出 | 系统临时目录，或仓库外的用户目录 |
| 本项目确实需要长期留存的通用说明 | 根目录 `AGENTS.md`，并说明理由 |

注意：本仓库内**不存在** `.workbuddy/` 目录属于正常状态，不要「帮你补上」。

## 三、相关工具规则

- CodeBuddy（IDE / Code CLI）角色卡路由：`agent/codebuddy/01_character_routing.md`
- WorkBuddy 桌面端角色卡路由：`agent/codebuddy/02_workbuddy_character_routing.md`
- 通用工程规则与改动纪律：`AGENTS.md`、`rules/`
