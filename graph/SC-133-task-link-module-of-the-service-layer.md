---
certainty: assumed
effort: 5
---

# SC-133: Task link module of the service layer

The module of the service layer ([DD-039](DD-039-one-logic-layer-for-ui-rest-api-and-mcp-server.md)) that records the links between a task and a task of another project, and works out which linked tasks are red. It keeps each link in a table of its own, once for each of its two tasks, so that the database holds a task in at most one link. It makes a link from a task, and removes one from either of its tasks, once the caller is found to have the read-write role in that task's project and read access to the other task's project. It refuses a link between two tasks of one project, a link of which either task is a milestone, and a link of a task that is linked already. It records each link made or removed in the audit log of the project of the task it was made or removed from, and in no other.

It moves, schedules, finishes and notifies nothing, and raises no red flag in the red flag register. Whether two linked tasks are red is worked out each time the link is read, from the two tasks' planned starts, planned finishes and statuses, so that nothing is stored, notified or warned of when they come to differ. A link, with whether it is red, is answered only to someone who can read both tasks' projects; to anyone else the task reads as linked to nothing.

Its routes are added to the REST API ([SC-026](SC-026-rest-api-routes.md)): read a task's link, link a task, remove a task's link, and read the links of every task of a project.

It is done when, through the REST API, a link can be made and removed by the rules of FR-217 and FR-219, and each of the two tasks' links reads as red exactly while FR-218 says the tasks are red.

It delivers:

- [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md): Let a task be linked to one task of another project
- [FR-218](FR-218-show-both-linked-tasks-in-red-while-they-mismatch.md): Show both linked tasks in red while their dates mismatch
- [FR-219](FR-219-require-write-access-in-one-s-own-project-and-rea.md): Require write access in one's own project and read access to the other to link two tasks

Origin: added by Claude for issue #288. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
