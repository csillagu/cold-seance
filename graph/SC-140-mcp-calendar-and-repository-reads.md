---
certainty: assumed
effort: 3
---

# SC-140: MCP calendar and repository reads

Two tools of the MCP server endpoint ([SC-027](SC-027-mcp-server-endpoint.md)): one that reads the global calendar and, for the people who hold a role in a project or for people named by username, each person's own days off and absences, narrowed to a date range when one is given; and one that lists the repositories a project pulls issues from. With them, the calendar module of the service layer ([SC-008](SC-008-calendar-and-availability-module-of-the-service-la.md)) lets anyone who can read a project a person can read read that person's own calendar and absences, so the REST API's routes for them and the UI follow the same rule ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)). Both tools read through the service layer, in the backend ([DD-043](DD-043-the-mcp-server-is-part-of-the-backend.md)).

It is done when the calendar tool answers the global calendar and each named or member person's days off and absences that the caller may read, refusing anyone else's; the REST API answers a person's calendar and absences to those who share a project with them; and the repository tool answers what the REST API's list of a project's repositories answers.

It delivers:

- [FR-227](FR-227-let-the-mcp-server-read-the-calendars-of-the-global.md): Let the MCP server read the global calendar and people's own calendars and absences
- [FR-228](FR-228-let-those-who-share-a-project-with-a-person-read-t.md): Let those who share a project with a person read that person's own calendar and absences
- [FR-229](FR-229-let-the-mcp-server-list-the-repositories-a-project-.md): Let the MCP server list the repositories a project pulls issues from

Origin: added by Claude for issue #290. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
