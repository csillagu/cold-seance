---
certainty: verified
---

# FR-068: Let the MCP server change the plan only by creating proposals and setting the status of the caller's own tasks

The system must reject any change to the plan made through the MCP server other than creating a proposal ([SRC-078](SRC-078-mcp-server-reads-the-plan-and-writes-only-by-creat.md), [SRC-006](SRC-006-ai-proposes-humans-approve.md)) and setting the status of a task assigned to the caller as [FR-235](FR-235-let-a-person-set-the-status-of-their-own-task-throu.md) allows ([SRC-309](SRC-309-a-person-sets-the-status-of-their-own-tasks-over-m.md)). Renaming a proposal ([FR-234](FR-234-let-whoever-may-edit-a-proposal-rename-it.md), [SRC-311](SRC-311-whoever-may-edit-a-proposal-may-rename-it-also-ove.md)) is not a change to the plan.

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #5. The wording is Claude's, not the stakeholder's; every obligation rests on a linked item. The exception for a person's own task's status was added for issue #290, from the owner's answer recorded in SRC-309.
