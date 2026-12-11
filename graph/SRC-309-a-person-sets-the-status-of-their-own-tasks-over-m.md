---
certainty: verified
source: design session
evidence: design session 2026-12-11; GitHub issue 290
---

# SRC-309: A person sets the status of their own tasks over MCP without a proposal

Through the MCP server, a contributor, a read-write member or an admin of a project sets the status of a task of that project assigned to them directly, without a proposal: to in progress, on hold or done, never cancelling it and never reopening a done one. Any other change of status through the MCP server still goes through a proposal. A read-only member still sets no status.

As received, in the design session of 2026-12-11, for issue #290, after the MCP review recorded in [SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md):

- Asked how a contributor's AI agent should set the status of tasks assigned to that contributor, with the options "Status-only proposal", "Direct over MCP", "Status-only, auto-applied" and "No change: use REST": "Status of tasks that are assigned to the person should now be settable without a proposal. Thats obviously for all roles, everyone can start their own work".
- Asked whether that includes a read-only member assigned to a task, with the options "Yes, read-only too" and "Contributor and up only": "Contributor and up only", offered as "Read-only stays unable to set any status. Contributors, read-write members and admins may set their own tasks' status directly, MCP included."
- Asked which status changes are allowed directly over MCP, with the options "Contributor's set for all" and "Whatever the role allows": "Contributor's set for all (Recommended)", offered as "Over MCP, everyone gets the same: in progress, on hold or done on a task assigned to them; no cancelling, no reopening. Anything else still goes through a proposal."

This makes an exception to the MCP server writing only by creating proposals ([SRC-078](SRC-078-mcp-server-reads-the-plan-and-writes-only-by-creat.md), [SRC-246](SRC-246-the-mcp-server-and-the-rest-api-create-proposals.md)), which otherwise still holds. Who may create a proposal ([SRC-245](SRC-245-only-a-project-s-read-write-members-and-admins-cr.md)) is unchanged.
