---
certainty: assumed
---

# FR-217: Let a task be linked to one task of another project

The system must let a task be linked to one task of another project, and reject linking it to a second one ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). It must reject a link of which either task is a milestone ([SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md)). It must let the link be removed from either of its two tasks, and keep it when either task is cancelled ([SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md)). The link puts no constraint between the two: moving or finishing either task changes neither the other nor anything in its project ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). It must record making or removing a link in the audit log of the project of the task it is made or removed from, and of no other project ([SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md), [FR-116](FR-116-record-every-change-in-an-audit-log.md)).

It serves [UC-040](UC-040-delegate-part-of-a-plan-to-another-project.md).

Origin: composed by Claude from the items linked above, for issue #286. The wording is Claude's, not the stakeholder's; every obligation rests on a linked item. Amended by Claude for issue #288 with the owner's answers recorded in [SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md).
