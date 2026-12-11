---
certainty: assumed
effort: 3
---

# SC-141: MCP proposal follow-up

Two tools of the MCP server endpoint ([SC-027](SC-027-mcp-server-endpoint.md)): one that lists the proposals the caller created, or those that change a project, narrowed by status; and one that reads a proposal with its live preview ([SC-011](SC-011-proposal-preview.md)) and its conflicts ([SC-047](SC-047-proposal-conflict-detector.md)). The list of the caller's own proposals is a new function of the proposal store ([SC-010](SC-010-proposal-store.md)); the rest calls the functions the REST API calls ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)).

It is done when both tools answer, for a proposal in each status, what the REST API answers for it, and list or read no proposal the caller may not read.

It delivers:

- [FR-230](FR-230-let-the-mcp-server-list-and-read-proposals-with-the.md): Let the MCP server list and read proposals with their status, preview and conflicts

Origin: added by Claude for issue #290. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
