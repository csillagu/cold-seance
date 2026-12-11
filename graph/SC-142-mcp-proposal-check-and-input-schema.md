---
certainty: assumed
effort: 5
---

# SC-142: MCP proposal check and input schema

A proposal check of the service layer ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)) and the MCP tool that calls it ([SC-027](SC-027-mcp-server-endpoint.md)): it makes the checks of creating a proposal ([SC-010](SC-010-proposal-store.md)), then, in a database transaction that is always rolled back, makes each group's changes alone on the live plan, then makes the groups that went through together, rescheduled, by the same modules the preview uses ([SC-011](SC-011-proposal-preview.md)); a group that went through alone but is refused together with the groups before it is refused too. It answers each group refused, with the change and why, and the differences and new red flags of the rest. With it, a JSON schema of the groups and of each kind of change, given as the input schema of the tools that create and check a proposal.

It is done when the check refuses what creating the proposal refuses, names every group the preview would refuse, answers the preview of the rest, and leaves the plan, the proposals, the notifications and the audit log as they were; and when every kind of change a proposal can hold validates against the schema and a change that lacks what its kind has does not.

It delivers:

- [FR-231](FR-231-let-the-mcp-server-check-a-proposal-without-storing.md): Let the MCP server check a proposal without storing it
- [FR-232](FR-232-describe-every-change-a-proposal-can-hold-in-the-mc.md): Describe every change a proposal can hold in the MCP server's input schema

Origin: added by Claude for issue #290. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
