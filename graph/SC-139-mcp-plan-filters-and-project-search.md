---
certainty: assumed
effort: 3
---

# SC-139: MCP plan filters and project search

The MCP server endpoint's plan-reading tool ([SC-027](SC-027-mcp-server-endpoint.md)) extended to read either a project or a saved view, opened as the REST API opens it, and to narrow the tasks by assignee, status, date range and unscheduled only, keeping only the relations and links of the tasks it keeps; the relations of a project's tasks read in one query rather than one per task. And a tool that searches the caller's projects by part of their name through the project search of the service layer ([SC-116](SC-116-project-search.md), [DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)).

It is done when the plan read with each filter, and with a saved view, keeps exactly the tasks the filter matches, and a project search through the MCP server answers what the REST API's search answers.

It delivers:

- [FR-225](FR-225-let-the-mcp-server-read-a-project-or-a-saved-view-.md): Let the MCP server read a project or a saved view, narrowed by filters
- [FR-226](FR-226-let-the-mcp-server-search-projects-by-part-of-thei.md): Let the MCP server search projects by part of their name

Origin: added by Claude for issue #289. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
