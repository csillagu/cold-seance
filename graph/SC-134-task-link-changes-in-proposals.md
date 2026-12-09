---
certainty: assumed
effort: 3
---

# SC-134: Task link changes in proposals

The two kinds of proposed change that link a task to a task of another project and remove a task's link, added to the proposal store ([SC-010](SC-010-proposal-store.md)) and to the making of an approved proposal's changes ([SC-048](SC-048-proposal-approval.md)). Each belongs to the project of the task it links or unlinks, whose part of the proposal approves it, and is made through the task link module ([SC-133](SC-133-task-link-module-of-the-service-layer.md)) by its rules, for whoever approved that part. The MCP server's tool that reads a plan ([SC-027](SC-027-mcp-server-endpoint.md)) answers the link of each of the plan's tasks, as the REST API reads it.

It is done when a proposal created through the MCP server that links two tasks makes the link once the linking task's project approves its part, and the MCP server reads the link back.

It delivers:

- [FR-205](FR-205-accept-any-change-to-a-project-s-tasks-in-a-propos.md): Accept any change to a project's tasks in a proposal
- [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md): Let a task be linked to one task of another project

Origin: added by Claude for issue #288. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
