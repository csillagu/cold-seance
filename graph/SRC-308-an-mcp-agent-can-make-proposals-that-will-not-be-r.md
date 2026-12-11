---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 290
---

# SRC-308: An AI agent connected over MCP can make proposals that will not be refused, and follow them up

An AI agent connected through the MCP server can learn what would make a proposal be refused before it makes it, and can follow its proposals after it has made them. The problems listed in the MCP review are all to be solved.

As received, in the review of the MCP server in the design session of 2026-12-09, recorded in issue #290: "I want all listed issues to be solved."

The issues listed in that review, as issue #290 records them:

- Holidays, weekends and people's absences are not exposed through the MCP server, yet a date on any of them is refused.
- Creating a proposal answers once. The agent cannot list its proposals, read one back, or see its status (waiting, approved, rejected, expired), its preview or its conflicts.
- The input of creating a proposal is described only in prose, so a client cannot check its arguments against it.
- Assigning a repository to a task in a proposal needs the repository's id, and the MCP server cannot list the repositories a project can use.
- An AI proposal may carry a title ([SRC-294](SRC-294-an-ai-proposal-may-carry-a-title-and-is-otherwise-.md)), and neither the service nor the MCP server supports it yet.
- A contributor may set the status of their own tasks, but creating a proposal needs the read-write role and the MCP server changes things only through proposals, so a contributor's agent cannot even propose "done" on that person's own task.

Issue #290 asks, besides, for a check of a proposal before it is submitted, which answers its preview, the red flags it would raise and what would be refused, and stores nothing.

As the plan stands, an absence does not make a date refused: it sets the person's capacity to 0 on those days, which turns their tasks red ([SRC-042](SRC-042-absences-set-a-person-s-capacity-to-0.md)). A day off in a person's own calendar does make a date refused for their tasks ([SRC-124](SRC-124-forbidden-dates-come-from-the-assignees-calendars.md)). The issue is recorded as it was stated.

Not stated: which actor besides an AI agent uses these.
