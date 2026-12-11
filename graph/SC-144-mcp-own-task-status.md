---
certainty: assumed
effort: 2
---

# SC-144: MCP own task status

A tool of the MCP server endpoint ([SC-027](SC-027-mcp-server-endpoint.md)) that sets the status of a task assigned to the caller, through the task status module of the service layer ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)), checked first as a contributor's change would be: the task assigned to the caller, the status in progress, on hold or done, the task not done; and the caller a contributor, read-write member or admin of its project.

It is done when the tool sets a task's status for each of those roles when it is assigned to them, and refuses, changing nothing, a task not assigned to the caller, a read-only caller, cancelling and reopening.

It delivers:

- [FR-235](FR-235-let-a-person-set-the-status-of-their-own-task-throu.md): Let a person set the status of their own task through the MCP server
- [FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md): Let the MCP server change the plan only by creating proposals and setting the status of the caller's own tasks

Origin: added by Claude for issue #290. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
