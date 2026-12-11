---
certainty: assumed
---

# FR-234: Let whoever may edit a proposal rename it

The system must let whoever may edit a proposal, the read-write members and admins of every project it changes, give it a title, change its title or remove it while the proposal waits for review, through the UI, the REST API and the MCP server alike, and count the rename as an edit: it restarts the proposal's 24 hours ([FR-081](FR-081-expire-a-proposal-untouched-for-24-hours.md)) and asks every project it changes to approve it again ([SRC-311](SRC-311-whoever-may-edit-a-proposal-may-rename-it-also-ove.md)).

It serves [UC-012](UC-012-review-and-approve-an-ai-proposal.md).

Origin: composed by Claude from the items linked above, for issue #290. The wording is Claude's, not the owner's; every obligation rests on a linked item. Renaming a proposal changes nothing in the plan.
