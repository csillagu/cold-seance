---
certainty: assumed
---

# FR-225: Let the MCP server read a project or a saved view, narrowed by filters

The system must let the MCP server read either one project's plan or one saved view, opened across every project it spans, but not both at once ([SRC-307](SRC-307-the-mcp-plan-read-is-a-project-or-a-saved-view-nar.md)), narrowed by any of these filters ([SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md)):

- an assignee, by username or as the caller;
- one or more statuses;
- a date range, which keeps the tasks whose planned dates overlap it and leaves out unscheduled ones ([SRC-307](SRC-307-the-mcp-plan-read-is-a-project-or-a-saved-view-nar.md));
- unscheduled tasks only.

Origin: composed by Claude from the items linked above, for issue #289. The wording is Claude's, not the owner's; every obligation rests on a linked item. No UC covers an AI agent reading its own work; the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md), and none of these reads changes the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)).
