---
certainty: assumed
---

# FR-227: Let the MCP server read the global calendar and people's own calendars and absences

The system must let the MCP server read the global calendar, its weekend days and company holidays ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)). It must also let it read each person's own days off and absences ([SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md)), for either of two sets of people the caller names: everyone who holds a role in a project the caller can read, or people named by username. A person named by username whose calendar the caller may not read ([FR-228](FR-228-let-those-who-share-a-project-with-a-person-read-t.md)) is refused.

It serves [UC-011](UC-011-an-ai-agent-proposes-a-plan-change.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. Reading changes nothing in the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)); the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md).
