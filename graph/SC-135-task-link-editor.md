---
certainty: assumed
effort: 3
---

# SC-135: Task link editor

The part of the task page that shows the task's link, if any: the task it is linked to, with that task's project and planned dates. To someone who may change the plan, it offers to link the task to a task of another project they can read, chosen by project and then by task, and to remove the link, with the reason shown when either is refused. It is part of the React frontend ([DD-045](DD-045-the-frontend-uses-react-built-with-vite.md)).

It is done when a task can be linked and unlinked from the task page, and a refused link shows the reason.

It delivers:

- [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md): Let a task be linked to one task of another project
- [FR-219](FR-219-require-write-access-in-one-s-own-project-and-rea.md): Require write access in one's own project and read access to the other to link two tasks

Origin: added by Claude for issue #288. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
