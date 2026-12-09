---
certainty: assumed
actor: Not stated (who may link the two tasks is an open question)
---

# UC-040: Delegate part of a plan to another project

## Goal

Plan a project at a high level and have a part of it planned in more detail and worked on in a dedicated project, without either project's changes editing the other ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

## Preconditions

- The main project and the project the part is delegated to both exist ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)). Who creates the delegated project is not stated.

## Steps

1. The actor plans the main project at a high level, with a task for the part to be delegated, such as two weeks of UI work ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).
2. They link that task to a task in the project the part is delegated to ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). Who makes the task in the delegated project is not stated.
3. Where people are assigned to both tasks, they set the main project's task's load to 0 for those people, so that their load is not counted twice ([SRC-302](SRC-302-double-counted-load-is-avoided-by-setting-the-main.md), [DD-010](DD-010-the-person-load-percentage-can-be-overridden-per-a.md)).
4. The delegated project's people plan the part at a lower level under their task, with sub-issues ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).

## Success criteria

- The main project's plan holds the part at a high level, the delegated project's plan holds it in detail, and the two tasks are linked ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).
- Moving either task moves nothing in the other project ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

## Failure modes

- When the two tasks' dates come to mismatch, both are shown in red; neither is moved ([SRC-301](SRC-301-linked-tasks-whose-dates-mismatch-are-both-red.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). If the time given is not enough, the delegated project's people ask the main project's owners for more outside the tool ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).

## Open questions

Not stated by the owner, and asked:

- Who may link two tasks, whether the other project must agree, and whether reading the other project is required.
- Whether a task may be linked to more than one task, for example a part split between two projects.
- Which dates are compared for a mismatch: start, finish or both.
- Whether the admins of both projects are notified of a mismatch.
- Whether the person moving a linked task whose other side has already started is warned before saving.
- Whether finishing the delegated project's task changes the main project's task.

Origin: composed by Claude from the items linked above, for issue #286. The order and wording of the steps are Claude's, not the stakeholder's; every step rests on a linked item. It awaits the owner's confirmation.
