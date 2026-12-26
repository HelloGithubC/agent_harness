# opencode 专用规则：插件化部署

> **部署说明**：本文件描述 opencode 全局配置的插件化部署流程。`agent/opencode/opencode.json` 是配置模板，`blsc-plugin.tar.gz`、`openkodo-plugin.tar.gz` 是插件产物，二者需一起落到目标机器的全局配置目录后才生效。

## 1. 部署目标

| 来源（本仓库） | 目标（全局配置目录） |
|---|---|
| `agent/opencode/opencode.json` | `~/.config/opencode/opencode.json` |
| `agent/opencode/blsc-plugin.tar.gz` | 解压到 `~/.config/opencode/plugins/`，得到 `plugins/blsc/` |
| `agent/opencode/openkodo-plugin.tar.gz` | 解压到 `~/.config/opencode/plugins/`，得到 `plugins/openkodo/` |
| `agent/opencode/character-routing-plugin.tar.gz` | 解压到 `~/.config/opencode/plugins/`，得到 `plugins/character-routing/` |
| `character/*.md` | `~/.config/opencode/character/`（见 `01_character_routing.md`） |
| `rules/*.md` 与角色卡路由 | 并入 `~/.config/opencode/AGENTS.md` |

Windows 下 `~/.config/opencode` 即 `C:\Users\<用户名>\.config\opencode`。

## 2. 配置结构

`opencode.json` 保留 `plugins` 与 `agents` 两项：

- `plugins`：插件清单，provider 与模型由插件在运行时注册，**不再手写 `providers` 块**。
- `agents`：内置 `general` / `explore` 的模型覆盖与六个备用快速子代理，详见 `03_subagent.md`。

示例：

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    "./plugins/blsc",
    "./plugins/openkodo",
    "./plugins/character-routing",
    "opencode-cmd-provider"
  ]
}
```

相对路径以包含该条目的配置文件所在目录为基准解析，因此 `./plugins/blsc` 指向 `~/.config/opencode/plugins/blsc`。

`plugins` 是 V2 字段，支持字符串包名与对象形式；旧的 `plugin` 字段（V1）仍被配置模式接受但已标记 deprecated，仅在兼容既有插件时保留，不要往里面新增条目。

## 3. 部署步骤

1. 复制配置：

   ```powershell
   Copy-Item D:\agent_harness\agent\opencode\opencode.json "$env:USERPROFILE\.config\opencode\opencode.json"
   ```

2. 解压插件到插件目录：

   ```powershell
   $plugins = "$env:USERPROFILE\.config\opencode\plugins"
   New-Item -ItemType Directory -Path $plugins -Force | Out-Null
   tar -xzf D:\agent_harness\agent\opencode\blsc-plugin.tar.gz   -C $plugins
   tar -xzf D:\agent_harness\agent\opencode\openkodo-plugin.tar.gz -C $plugins
   tar -xzf D:\agent_harness\agent\opencode\character-routing-plugin.tar.gz -C $plugins
   ```

   解压后应为 `plugins/blsc/`、`plugins/openkodo/`、`plugins/character-routing/`；`blsc` 另外带 `catalog.json`、`package.json`、`rpc.js`、`tui.js`、`pricing.mjs`、`gui-experimental.cjs`、`README.md`，`character-routing` 仅含 `index.js`。

3. 安装 Command Code 订阅插件：

   ```powershell
   opencode plugin add opencode-cmd-provider
   ```

   该命令从 npm 拉取并缓存插件，然后把条目写进全局 `opencode.json` 的 `plugins` 数组。它是唯一一个需要联网安装的插件，另外两个来自本地 tarball。

4. 连接凭据（三选一按需执行）：

   ```powershell
   opencode auth list
   ```

   在 TUI 内执行 `/connect` 选择对应 integration（`BLSC`、`OpenKodo`、`CommandCode`）并粘贴 key，或设置环境变量（`BLSC_API_KEY`、`OPENKODO_API_KEY`、`COMMANDCODE_API_KEY`）。BLSC 与 OpenKodo 均通过 V2 `ctx.integration.transform` 注册了同名 integration；BLSC 优先读取服务器进程的 `BLSC_API_KEY` 再回退到存储的集成凭据，OpenKodo 则优先使用存储的凭据、环境变量兜底，二者都不读取任何本地 key 文件。Command Code 插件还会复用 `~/.commandcode/auth.json` 中已有的 CLI 登录。

5. 重载并校验：

   ```powershell
   opencode reload
   opencode models
   ```

   `opencode models` 输出中应能看到 `blsc/`、`openkodo/`、`commandcode/` 三类前缀。

## 4. 插件行为说明

### blsc

- 通过 V2 `ctx.integration.transform` 注册 `blsc` integration（`key` 方法 label `BLSC API key`，`env` 方法 `BLSC_API_KEY`），provider 挂 `integrationID: "blsc"`，因此 `/connect` 中可见；密钥解析顺序为服务器进程环境变量 `BLSC_API_KEY` → 已激活的 `blsc` 集成凭据，不读取任何本地 key 文件。
- 事实源是 `plugins/blsc/catalog.json`（当前 18 个模型），启动时不联网、不设定时器。
- 手动维护使用 TUI 命令：`/blsc-sync`（dry-run）、`/blsc-sync update`（更新价格并删除已下线模型）、`/blsc-sync update <modelID>`（额外手工新增指定模型，需通过家族、chat 判定与探测请求）。
- 价格只在命令执行时抓取，抓取失败的家族保留旧价格并标记 `costStatus: "stale"`。

### openkodo

- 启动时抓取 `https://api.openkodo.dev/api/public/models`，用实时目录覆盖 provider 的模型清单，默认每 30 分钟刷新一次（`OPENKODO_REFRESH_MINUTES`，设为 0 关闭）；实时目录中已消失的模型会被裁剪（`OPENKODO_PRUNE=0` 可改为并集）。
- 抓取失败时保留配置/上次的模型清单作为离线兜底；此时 integration 注册不受影响，`/connect` 依旧可用。
- 认证走 V2 `ctx.integration` 域（与 `opencode-cmd-provider` 的 `registerIntegration` 同款模式）：插件注册 `openkodo` integration，声明 `key`（label `OpenKodo API key`）与 `env`（`OPENKODO_API_KEY`）两种认证方式，provider 挂 `integrationID: "openkodo"`。`/connect` 可直接为 OpenKodo 存储 API key；存储凭据优先，环境变量仅在没有存储凭据时兜底。凭据由宿主注入 provider 请求设置，插件不读写任何本地 key 文件。
- 不要改用 `opencode plugin add openkodo`：npm 上的 `openkodo@0.3.4` 的 V2 入口调用了 `ctx.provider.set` 与 `ctx.auth`，这两个在 V2 插件上下文中不存在（对应能力分别是 `provider.transform` 与 `ctx.integration`），结果能加载但注册不出任何 provider。本仓库的 tarball 是按 V2 transform/integration API 写的本地实现。

### character-routing

- 在每次模型请求派发前，按该请求实际使用的 `providerID/modelID` 匹配角色卡并注入 system 部分；覆盖 agent 循环的所有请求（含工具续跑），标题生成与 compaction 摘要不受影响。
- 人格防陈旧（仅 opencode 侧，其他 agent 不适用）：
  - `session.context` hook 每条 agent 循环请求都在卡片后追加「生效边界」声明（点名当前卡），并把短提醒附到最后一条 user 消息尾部（仅影响发出请求，不进持久化历史）；检测到会话内切换时声明升级为显式「旧模型+旧卡 → 新模型+新卡」，窗口状态持久化在插件目录 `switched.json`（跨 reload 保留），直到该会话发生 compaction 才关闭。切换事件写入 `routing.log`。
  - 注册 `session.compaction` hook，向隐藏摘要请求注入规则，禁止摘要记录助手自称、语气、称呼、角色动作与人设描述，阻断旧人格经摘要固化。
- 路由表与匹配规则见 `01_character_routing.md` 第 2 节；卡片正文不进历史，切换模型自动换卡。
- 角色卡目录按优先级解析：环境变量 `CHARACTER_ROUTING_DIR` → 插件目录上两级的 `~/.config/opencode/character/` → `~/.config/opencode/character/`。
- 每个唯一 `providerID/modelID` 首次解析时向 `plugins/character-routing/routing.log` 写入一条映射决策（未命中时附带 warning；插件 console 输出不会进入 `opencode.log`，该文件是唯一可靠审计路径）。
- 修改角色卡或插件源码后需 `opencode reload` 清空缓存；插件注入失败时只记日志，不会中断模型请求。

### opencode-cmd-provider

- 由 `opencode plugin add opencode-cmd-provider` 安装，提供 `commandcode` provider 与 `[CMD]` 前缀模型，并附带终端侧边栏与桌面端的 Rate & usage 面板。
- 更新用 `opencode plugin update`，之后仍需 `opencode reload`。
- 卸载用 `opencode plugin remove opencode-cmd-provider`。

## 5. 校验清单

- `opencode plugin list` 能看到 `opencode-cmd-provider`。
- `opencode models` 中三类前缀齐全，且 `blsc` 模型数等于 `catalog.json` 条目数。
- `opencode auth list` 中 BLSC、Command Code、OpenKodo 显示 stored。
- 改动配置后先 `opencode reload`；仅重开 TUI 不会重载后台服务已加载的插件，必要时用 `opencode service restart`。

## 6. 维护约定

- 新增或删除插件只改 `opencode.json` 的 `plugins` 数组；provider 的模型清单由插件负责，不要回填到 `providers`。
- 子代理的增删与模型调整只改 `opencode.json` 的 `agents` 对象，并同步 `03_subagent.md`。
- 本目录不保留插件的解压副本，插件源码只以 `*-plugin.tar.gz` 形式随仓库分发，避免目录版与 tarball 版本漂移。
- 修改插件源码后重新打包：`tar -czf blsc-plugin.tar.gz -C <插件父目录> blsc`，并同步更新本文件中的文件清单。
