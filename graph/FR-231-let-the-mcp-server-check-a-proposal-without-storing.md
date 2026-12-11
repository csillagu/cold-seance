---
certainty: assumed
---

# FR-231: Let the MCP server check a proposal without storing it

The system must let the MCP server check the groups of changes of a proposal before it is created, refusing them as creating the proposal would, and otherwise answering the groups that would be refused when the proposal is previewed, each with why, and the preview and the new red flags of the groups that would go through ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)). Each group is tried on its own copy of the plan ([SRC-312](SRC-312-checking-a-proposal-before-submitting-names-every-.md)). The check stores nothing: no proposal, no change to the plan, no notification and no entry in the audit log ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)).

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. The preview it answers is the one of [FR-072](FR-072-preview-a-proposal-against-the-current-plan.md); the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md).
