---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 286
---

# SRC-300: A delegated task is linked to a task of the other project, with no constraint between them

The main project's task for a delegated part is linked to a task in the project the part is delegated to. The link puts no constraint between the two tasks: when one moves, the other does not move. A change in the main project does not edit the delegated project's task, and a change in the delegated project does not push the main project's timeline.

As received, in the design session of 2026-12-09, after Claude suggested modelling a delegated part as a milestone: "Automatic editing the subprojects main task when the main projects gets edited is shitty, same for subproject pushing the top projects tomeline, that does suck, yes we need a good enough solution I would say." Then, as the owner's own proposal: "Maybe the task in the main is just connected to another task, without any constraint (pike if one task moves, the second moves too) it just links the two tasks??"

The owner's later answers in the same session build on this link. "Pike" is read as "like": the link is without a constraint of the kind where, if one task moves, the second moves too.

Not stated: who may link two tasks, whether the other project must agree to it, whether reading the other project is required, and whether a task may be linked to more than one task.
