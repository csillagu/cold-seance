---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 289
---

# SRC-307: Reading a plan through the MCP server reads a project or opens a saved view, narrowed by filters

Reading a plan through the MCP server reads either one project or one saved view, opened as itself, across every project it spans. The filters then narrow whichever was read. A date range keeps the tasks whose planned dates overlap it.

As received, in the design session of 2026-12-09, for issue #289, after the MCP review recorded in [SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md):

- Asked what reading a plan with a saved view should do, saved views belonging to a project, a group or a person and group and personal views spanning several projects, with the options "Apply its filter to this project", "Only this project's views" and "Open the view itself": "Open the view itself", offered as "Answer the view's tasks across every project it spans. The projectId is then ignored."
- Asked how a view combines with the project and the other filters, with the options "projectId or view, then filters", "View ignores everything else" and "View plus projectId narrows": "projectId or view, then filters (Recommended)", offered as "Give exactly one of projectId and view. The other filters (assignee, status, dates, unscheduled) then narrow whichever was given."
- Asked which tasks a date range keeps, with the options "Planned dates overlap range" and "Planned dates wholly inside": "Planned dates overlap range (Recommended)", offered as "A task is kept when its planned start to planned finish overlaps the range. Unscheduled tasks are left out."
