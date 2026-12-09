---
certainty: assumed
effort: 5
---

# SC-138: MCP work, task and issue lookups

Three tools of the MCP server endpoint ([SC-027](SC-027-mcp-server-endpoint.md)), each with its function in the service layer ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)): one that lists a person's assigned tasks across the projects the caller can read, in the four overlapping groups with the blockers of each blocked task; one that reads a task with its parent, subtasks, blockers, the tasks it blocks and its GitHub issue; and one that finds the task linked to a GitHub issue by repository owner, name and issue number, answering no task when there is none or the caller cannot read its project.

It is done when each tool answers as its FR states, for the caller and for another person by username, and never names a task of a project the caller cannot read.

It delivers:

- [FR-222](FR-222-let-the-mcp-server-list-a-person-s-work-in-four-gr.md): Let the MCP server list a person's work in four groups
- [FR-223](FR-223-let-the-mcp-server-read-one-task-with-its-relation.md): Let the MCP server read one task with its relations and its GitHub issue
- [FR-224](FR-224-let-the-mcp-server-find-the-task-linked-to-a-githu.md): Let the MCP server find the task linked to a GitHub issue

Origin: added by Claude for issue #289. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
