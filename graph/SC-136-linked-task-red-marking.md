---
certainty: assumed
effort: 2
---

# SC-136: Linked task red marking

The marking of a linked task in red, with a note naming the task it is linked to, on the Gantt timeline ([SC-031](SC-031-gantt-timeline.md)), the Kanban board ([SC-030](SC-030-kanban-view-component.md)) and the task link editor ([SC-135](SC-135-task-link-editor.md)), while the task's link reads as red. It is part of the React frontend ([DD-045](DD-045-the-frontend-uses-react-built-with-vite.md)).

It is done when two linked tasks whose planned dates differ both show red, with the note, on their projects' Gantt and Kanban and on their task pages, and neither does once their dates agree.

It delivers:

- [FR-218](FR-218-show-both-linked-tasks-in-red-while-they-mismatch.md): Show both linked tasks in red while their dates mismatch

Origin: added by Claude for issue #288. The boundary, name and the "done when" are Claude's; it awaits the owner's confirmation. Effort: Claude's estimate; it awaits the owner's confirmation.
