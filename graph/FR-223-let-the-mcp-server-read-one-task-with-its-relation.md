---
certainty: assumed
---

# FR-223: Let the MCP server read one task with its relations and its GitHub issue

The system must let the MCP server read one task together with its parent, its subtasks, the tasks that block it, the tasks it blocks, and its GitHub issue ([SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md)), showing only the related tasks the caller can read.

Origin: composed by Claude from the items linked above, for issue #289. The wording is Claude's, not the owner's; every obligation rests on a linked item. No UC covers an AI agent reading its own work; the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md), and none of these reads changes the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)).
