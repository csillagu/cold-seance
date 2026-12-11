---
certainty: assumed
effort: 5
---

# SC-143: Proposal title

A title column of the proposals, given when a proposal is created through the REST API or the MCP server ([SC-010](SC-010-proposal-store.md)), and a rename action beside the edit actions ([SC-045](SC-045-proposal-edit-and-reject-actions.md)), with its REST route and MCP tool, which sets or removes the title as an edit. In the UI, the proposal list and the proposal page name a proposal by its title, or by who created it and the projects it changes, and the proposal page lets whoever may edit it rename it.

It is done when a title given at creation is answered by every read of the proposal and shown in the UI; an untitled proposal is named by its creator and projects; and a rename by an editor, through any channel, changes the title, restarts the 24 hours and asks every project to approve again, while a rename by anyone else, or of a proposal no longer waiting, is refused.

It delivers:

- [FR-233](FR-233-let-a-proposal-carry-a-title-and-name-it-by-it.md): Let a proposal carry a title, and name it by it
- [FR-234](FR-234-let-whoever-may-edit-a-proposal-rename-it.md): Let whoever may edit a proposal rename it

Origin: added by Claude for issue #290. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
