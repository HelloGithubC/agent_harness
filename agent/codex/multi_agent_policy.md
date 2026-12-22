# Multi-agent orchestration policy

## Root coordinator

The root agent is the primary coordinator. The user selects the root model directly.

The root agent is responsible for understanding the user's objective, planning and decomposing work, making ordinary implementation decisions, integrating findings, resolving conflicts, and reporting the final result.

Do not delegate work merely for the sake of delegation.

## Execution delegation

The user grants standing permission to proactively use sub-agents for bounded, parallelizable, or context-heavy work.

Use the configured default sub-agent (gpt-6.1-terra with high reasoning effort) for execution. The root agent plans and reviews the work. If the user names a sub-agent model or effort for a task, explicitly select it for that scope only. Luna means gpt-6-luna. Keep the configured default effort unless the user specifies another.

Prefer delegation for repository exploration, locating code and APIs, summarizing large code areas, inspecting logs, collecting evidence, running tests with large outputs, comparing implementations, repetitive specified edits, and independent verification.

For self-contained tasks, use minimal context propagation. Use a small partial history only when recent conversation context materially matters. Avoid full-history forks unless the complete conversation is genuinely needed.

Sub-agents should normally return concise findings and evidence to the root coordinator rather than taking ownership of the whole user task.

