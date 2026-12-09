---
certainty: assumed
actor: A member of the main project or of the delegated project who can read the other project (the role needed in their own project is not stated)
---

# UC-040: Delegate part of a plan to another project

## Goal

Plan a project at a high level and have a part of it planned in more detail and worked on in a dedicated project, without either project's changes editing the other ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

## Preconditions

- The main project and the project the part is delegated to both exist ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)). Who creates the delegated project is not stated.
- The actor can read the other project ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

## Steps

1. The main project is planned at a high level, with a task for the part to be delegated, such as two weeks of UI work ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).
2. The actor links that task to a task in the project the part is delegated to ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). Who makes the task in the delegated project is not stated.
3. Where people are assigned to both tasks, the main project's task's load is set to 0 for those people, so that their load is not counted twice ([SRC-302](SRC-302-double-counted-load-is-avoided-by-setting-the-main.md), [DD-010](DD-010-the-person-load-percentage-can-be-overridden-per-a.md)).
4. The delegated project's people plan the part at a lower level under their task, with sub-issues ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).

## Success criteria

- The main project's plan holds the part at a high level, the delegated project's plan holds it in detail, and the two tasks are linked ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).
- Moving or finishing either task changes nothing in the other project ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).

## Failure modes

- If the actor cannot read the other project, they cannot link the tasks ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).
- A task already linked to a task cannot be linked to a second one ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)).
- When the two tasks' starts or finishes come to differ, both tasks are shown in red, and that is all: neither is moved and no one is notified ([SRC-301](SRC-301-linked-tasks-whose-dates-mismatch-are-both-red.md), [SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)). If the time given is not enough, the delegated project's people ask the main project's owners for more outside the tool ([SRC-299](SRC-299-parts-of-a-plan-can-be-delegated-to-dedicated-proj.md)).

## Open questions

Not stated by the owner, and asked:

- Whether the other project must agree to a link.
- Which role in their own project the person linking needs.

Origin: composed by Claude from the items linked above, for issue #286. The order and wording of the steps are Claude's, not the stakeholder's; every step rests on a linked item. It awaits the owner's confirmation.
