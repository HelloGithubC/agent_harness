# 全局子代理模型策略

- 调用 `invoke_subagent` 启动子代理时，默认显式传入 `Model: "Gemini Hydrogen (High)"`，不要省略 `Model` 或使用 `"inherit"`。
- 仅当用户在当前会话或任务中明确指定其他子代理模型时，在该范围内按用户指定模型传参；其余情况一律保持 `"Gemini Hydrogen (High)"`。
- 若使用 `swarm`（`action: "add"`）启动协作 worker 且用户未单独指定模型，同样优先传入 `model: "Gemini Hydrogen (High)"`。
