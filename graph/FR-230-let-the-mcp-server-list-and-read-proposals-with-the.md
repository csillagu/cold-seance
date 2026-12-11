---
certainty: assumed
---

# FR-230: Let the MCP server list and read proposals with their status, preview and conflicts

The system must let the MCP server list the proposals the caller created and the proposals that change a project the caller can read, narrowed to some statuses when the caller asks; and read one proposal with its status (waiting, approved, rejected or expired), the approvals of its parts, its live preview and its conflicts, as the REST API gives each ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)). Only proposals the caller may read are listed or read ([FR-106](FR-106-let-the-read-only-role-view-everything-and-edit-no.md)).

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. Reading changes nothing in the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)); the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md).
