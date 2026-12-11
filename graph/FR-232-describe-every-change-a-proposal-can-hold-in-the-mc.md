---
certainty: assumed
---

# FR-232: Describe every change a proposal can hold in the MCP server's input schema

The system must describe, in the input schema of the MCP server's tools that create and check a proposal, every kind of change a proposal can hold ([FR-205](FR-205-accept-any-change-to-a-project-s-tasks-in-a-propos.md)) with the fields of each kind, which of them it requires and the values each takes, so that a client can check its arguments against the schema before sending them ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)).

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. The schema describes the input; the service layer still decides what is valid ([FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md)).
