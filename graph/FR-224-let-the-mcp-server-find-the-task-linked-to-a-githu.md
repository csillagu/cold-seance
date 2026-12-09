---
certainty: assumed
---

# FR-224: Let the MCP server find the task linked to a GitHub issue

The system must let the MCP server answer, for a GitHub issue named by its repository's owner and name and its number, the task linked to it, if the caller can read that task's project, and otherwise no task ([SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md)).

Origin: composed by Claude from the items linked above, for issue #289. The wording is Claude's, not the owner's; every obligation rests on a linked item. No UC covers an AI agent reading its own work; the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md), and none of these reads changes the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)).
