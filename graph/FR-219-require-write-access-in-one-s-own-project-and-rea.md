---
certainty: assumed
---

# FR-219: Require write access in one's own project and read access to the other to link two tasks

The system must reject making or removing a link between a task and a task of another project from someone who does not have the read-write role in the project of the task they link or unlink from, or who cannot read the other task's project ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md), [SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md), [SRC-092](SRC-092-read-write-role.md), [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md)). It must not require the other project's agreement ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

It serves [UC-040](UC-040-delegate-part-of-a-plan-to-another-project.md).

Origin: composed by Claude from the items linked above, for issue #286. The wording is Claude's, not the stakeholder's; every obligation rests on a linked item. Amended by Claude for issue #288 with the owner's answers recorded in [SRC-303](SRC-303-a-link-between-tasks-can-be-removed-from-either-s.md).
