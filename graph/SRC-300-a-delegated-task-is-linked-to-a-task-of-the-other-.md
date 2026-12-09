---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 286
---

# SRC-300: A delegated task is linked to a task of the other project, with no constraint between them

The main project's task for a delegated part is linked to a task in the project the part is delegated to. The link puts no constraint between the two tasks: when one moves, the other does not move. A change in the main project does not edit the delegated project's task, and a change in the delegated project does not push the main project's timeline. Finishing the delegated project's task changes nothing in the main project's task. A task is linked to one task only. Either side can make the link on its own, without the other project agreeing. Linking needs read access to the other project (to the main project from the delegated project's side, and to the delegated project from the main project's side) and write access in one's own.

As received, in the design session of 2026-12-09, after Claude suggested modelling a delegated part as a milestone: "Automatic editing the subprojects main task when the main projects gets edited is shitty, same for subproject pushing the top projects tomeline, that does suck, yes we need a good enough solution I would say." Then, as the owner's own proposal: "Maybe the task in the main is just connected to another task, without any constraint (pike if one task moves, the second moves too) it just links the two tasks??"

The owner's later answers in the same session build on this link. "Pike" is read as "like": the link is without a constraint of the kind where, if one task moves, the second moves too.

Asked later in the same session:

- Who may link two tasks, whether the other project must agree, and whether reading the other project is required: "read access os needed to the main project, and vica versa."
- Whether a task may be linked to more than one task, for example a part split between two projects: "just 1".
- Whether finishing the delegated project's task changes the main project's task: "no nothing".
- Whether the other project must agree to a link, or either side can link on its own: "Either side can do that."
- Which role the person linking needs in their own project, read-write or read: "write too".

"Os" is read as "is". "Write too" is read as the read-write role in one's own project, in addition to read access to the other ([SRC-092](SRC-092-read-write-role.md)).
