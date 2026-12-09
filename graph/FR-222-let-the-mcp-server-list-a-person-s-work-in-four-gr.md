---
certainty: assumed
---

# FR-222: Let the MCP server list a person's work in four groups

The system must let the MCP server list the tasks a person is assigned to, across every project, the caller's own or, by username, another person's ([SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md)), in four groups, a task being listed in every group it fits ([SRC-306](SRC-306-an-mcp-answer-names-its-people-and-my-work-groups-.md)):

- overdue: not done or cancelled, and its planned finish is before today, or it is not started and its planned start is before today;
- in progress: its status is in progress;
- starting soon: not started, with its planned start from today to a number of days after today that the caller chooses, 7 when the caller does not choose;
- blocked: not done or cancelled, and at least one of its blockers is neither done nor cancelled, with those blockers named.

A task that fits none of the groups is left out ([SRC-306](SRC-306-an-mcp-answer-names-its-people-and-my-work-groups-.md)). Of another person's tasks, only those in projects the caller can read are listed ([SRC-306](SRC-306-an-mcp-answer-names-its-people-and-my-work-groups-.md)).

Origin: composed by Claude from the items linked above, for issue #289. The wording is Claude's, not the owner's; every obligation rests on a linked item. No UC covers an AI agent reading its own work; the MCP server's roles and rules are those of [FR-113](FR-113-apply-the-same-roles-to-api-tokens-and-mcp-server.md) and [FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md), and none of these reads changes the plan ([FR-068](FR-068-let-the-mcp-server-change-the-plan-only-by-creatin.md)).
