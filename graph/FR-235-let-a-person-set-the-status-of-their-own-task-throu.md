---
certainty: assumed
---

# FR-235: Let a person set the status of their own task through the MCP server

The system must let a contributor, read-write member or admin of a project set, through the MCP server and without a proposal, the status of a task of that project assigned to them to in progress, on hold or done, and reject through the MCP server, without a proposal, every other status change: on a task not assigned to the caller, by a read-only member, cancelling a task, or reopening a done one ([SRC-309](SRC-309-a-person-sets-the-status-of-their-own-tasks-over-m.md)).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. The change is checked by the same rules as the same change made through the UI or the REST API ([FR-115](FR-115-apply-the-same-rules-to-the-ui-the-rest-api-and-th.md)), and recorded in the audit log ([FR-116](FR-116-record-every-change-in-an-audit-log.md)). Who may create a proposal is unchanged ([FR-203](FR-203-let-only-read-write-members-and-admins-create-a-pr.md)): a contributor still cannot.
