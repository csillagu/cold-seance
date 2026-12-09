---
certainty: assumed
effort: 3
---

# SC-137: MCP identity and people's names

A tool of the MCP server endpoint ([SC-027](SC-027-mcp-server-endpoint.md)) that answers the caller's own account, their role in each project they can read and whether that role lets them create a proposal there; and, added to every answer of the MCP server's tools that names people by account id, a map from each of those ids to the person's username. The map is read in one query from the ids the answer already holds, so it names nobody the caller could not read about. Both read through the service layer ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)), in the backend ([DD-043](DD-043-the-mcp-server-is-part-of-the-backend.md)).

It is done when the identity tool answers the caller's account, roles and proposal rights as the REST API's session and role checks would, and each answer naming people carries every named person's username and no one else's.

It delivers:

- [FR-220](FR-220-let-the-mcp-server-tell-the-caller-who-they-are.md): Let the MCP server tell the caller who they are
- [FR-221](FR-221-give-the-username-of-each-person-an-mcp-answer-nam.md): Give the username of each person an MCP answer names

Origin: added by Claude for issue #289. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
