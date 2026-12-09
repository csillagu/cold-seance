---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 289
---

# SRC-305: An AI agent connected over MCP can find who it is, people's names and its tasks

An AI agent connected through the MCP server can learn which account it is, the usernames of the people it reads about, and its own tasks. The problems listed in the MCP review are all to be solved.

As received, in the review of the MCP server in the design session of 2026-12-09, recorded in issue #289: "it is definitely a problem that the usernames cannot be retreived, neither can \"my tasks\"", and "I want all listed issues to be solved."

The issues listed in that review, as issue #289 records them:

- The MCP server has nothing that tells the agent which account it is, its role in each project it can read, and whether it can create proposals there.
- Every person in its answers is a bare account id, with no username.
- It cannot list a person's tasks across all projects, the caller's own or another person's named by username, grouped as overdue, in progress, starting soon, and blocked, naming the blockers.
- It cannot read one task with its parent, its subtasks, its blockers, the tasks it blocks, and its GitHub issue.
- It cannot go from a GitHub issue, named by its repository and number, to the task linked to it, if the caller can read that task's project.
- Reading a plan always returns the whole project: it cannot be filtered by assignee (the caller included), status, a date range, unscheduled tasks only, or a saved view.
- It cannot search projects by part of their name, as the REST API can.

Not stated: which actor besides an AI agent uses these.
