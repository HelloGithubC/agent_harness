# Codex 多代理配置与部署

本目录保存多代理配置的源文件，供同步到其他服务器。内容基于本机 `~/.codex/config.toml` 和 `~/.codex/AGENTS.md` 整理，并移除了 Astra 逐次授权规则；不包含账号、凭据或机器专属项目配置。

## 文件与作用

- `multi_agent_config.toml`：多代理配置片段，启用多代理，默认子代理使用 `gpt-6.1-terra`、`high` 推理强度，并发上限为 4。
- `multi_agent_policy.md`：主代理协调与委派的行为规则；主代理模型由用户直接选择。

## 在目标服务器部署

1. 同步本仓库到目标服务器，并确认目标 Codex 版本和账号支持这些配置项及模型。
2. 备份目标服务器的 `~/.codex/config.toml` 和 `~/.codex/AGENTS.md`（若存在）。
3. 将 `multi_agent_config.toml` 的键合并到 `~/.codex/config.toml` 对应表中。若表或键已存在，修改对应值，不要重复声明 TOML 表或键；保留目标服务器的其他设置。若 `[features.multi_agent_v2]` 中的 `root_agent_usage_hint_text` 或 `subagent_developer_instructions` 含旧的 Astra 授权规则，删除相应旧设置；若还包含其他需要保留的指令，只删除其中的旧规则。
4. 将 `multi_agent_policy.md` 的内容合并到 `~/.codex/AGENTS.md`。若已有同名策略，替换该策略段，避免重复或冲突；保留其他规则。
5. 重新启动 Codex 会话，检查配置加载结果及子代理模型和并发设置。

本仓库中的片段不会自动部署到用户配置目录。配置和规则均可能受到 Codex 版本、模型可用性及更高优先级指令影响。
