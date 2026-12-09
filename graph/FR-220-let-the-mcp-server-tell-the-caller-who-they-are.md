---
certainty: assumed
---

# FR-220: Let the MCP server tell the caller who they are

The system must let the MCP server answer the caller's own account: its id, its username and whether it is a system admin; the caller's role in each project they can read; and, for each of those projects, whether the caller can create a proposal there ([SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md)).

Origin: composed by Claude from the items linked above, for issue #289. The wording is Claude's, not the owner's; every obligation rests on a linked item. No UC covers an AI agent reading its own work; the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md), and none of these reads changes the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)).
