---
certainty: assumed
---

# FR-231: Let the MCP server check a proposal without storing it

The system must let the MCP server check a proposal's groups of changes before the proposal is created ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)):

- what creating the proposal would refuse, such as a change of a kind no proposal holds or a project the caller may not create proposals in, the check refuses the same way;
- otherwise, it answers each group whose changes could not be made on the plan as it is now, with the change and why, and the preview and the new red flags of the other groups ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)).

 Whether a group could be made is decided for each group on its own ([SRC-312](SRC-312-checking-a-proposal-before-submitting-names-every-.md)). The check stores nothing: no proposal, no change to the plan, no notification and no entry in the audit log ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)).

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. The preview it answers is the one of [FR-072](FR-072-preview-a-proposal-against-the-current-plan.md); the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md).
