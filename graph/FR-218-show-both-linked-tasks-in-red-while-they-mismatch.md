---
certainty: assumed
---

# FR-218: Show both linked tasks in red while their dates mismatch

The system must show both of two linked tasks in red, each in its own project, while their planned starts differ or their planned finishes differ ([SRC-301](SRC-301-linked-tasks-whose-dates-mismatch-are-both-red.md), [SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md), [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md)). A planned date differs from no date, and no date does not differ from no date ([SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md)). It must not show them red because of the link while either of them is cancelled ([SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md), [SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md)). It must show the link, and the red it brings, only to someone who can read both tasks' projects ([SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md)). It must send no notification of the mismatch, and give no warning before a change that brings it about ([SRC-301](SRC-301-linked-tasks-whose-dates-mismatch-are-both-red.md)).

It serves [UC-040](UC-040-delegate-part-of-a-plan-to-another-project.md).

Origin: composed by Claude from the items linked above, for issue #286. The wording is Claude's, not the stakeholder's; every obligation rests on a linked item. Amended by Claude for issue #288 with the owner's answers recorded in [SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md) and [SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md).
