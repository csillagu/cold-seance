---
certainty: verified
source: design session
evidence: design session 2026-12-11; GitHub issue 290
---

# SRC-311: Whoever may edit a proposal may rename it, also over MCP, and a rename is an edit

A proposal's title can be changed after it is created by whoever may edit the proposal, through the UI, the REST API or the MCP server, while it waits for review. A rename counts as any other edit: it restarts the proposal's 24 hours and asks every project it changes to approve it again.

As received, in the design session of 2026-12-11, for issue #290, after the MCP review recorded in [SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md), about the title of [SRC-294](SRC-294-an-ai-proposal-may-carry-a-title-and-is-otherwise-.md):

- Asked whether a proposal's title can be changed after it is created, with the options "Set at creation only" and "Reviewers can change it": "Reviewer and agent editing it can rename it".
- Asked who the agent is, the MCP server editing no proposal and editing being for the project's read-write members and admins through the UI or the REST API: "Through the mcp,  but also other edits should be doable over mcp, no? Is that a next gh issue".
- Asked who may rename a proposal through MCP, with the options "Anyone who may edit it" and "Creator over MCP, editors elsewhere": "Anyone who may edit it (Recommended)", offered as "Whoever may edit the proposal (read-write or admin in every project it changes) may rename it, through the UI, the REST API or MCP, while it waits for review."
- Asked whether renaming counts as an edit, an edit restarting the 24 hours and asking every project to approve again, with the options "Neither", "Restarts 24 h only" and "Like any edit": "Like any edit", offered as "A rename restarts the 24 hours and asks every project to approve it again."

Not decided here: whether the other edits of a proposal (replacing or dropping a group, rejecting it) are to be made through the MCP server too. The owner asked whether that is a next issue.
