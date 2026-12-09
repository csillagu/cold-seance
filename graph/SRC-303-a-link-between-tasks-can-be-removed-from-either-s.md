---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 288
---

# SRC-303: A link between tasks can be removed from either side, holds no milestone, can be proposed, and stays when a task is cancelled

A link between a task and a task of another project can be removed from either side, by someone who has the read-write role in their own project and can read the other project, as for making it. A milestone cannot be linked, on either side; only tasks can. A proposal can hold making or removing a link, so an AI agent can propose it through the MCP server; it is approved by the project of the task it is made from, and the same role and read rules are checked when it is applied. Making or removing a link is recorded in the audit log of the project of the task it is made from or removed from only. When one of two linked tasks is cancelled, the link stays.

As received, in the design session of 2026-12-09, recorded in issue #288, after Claude reported that the items of issue #286 ([SRC-300](SRC-300-a-delegated-task-is-linked-to-a-task-of-the-other-.md)) say how a link is made and nothing more:

- Asked whether a link between two tasks can be removed, and by whom, with the options "Either side, same rules", "Either side, own role only" and "Cannot be removed": "Either side, same rules (Recommended)", offered as "Anyone with the read-write role in either task's project who can read the other project may remove it, as for linking."
- Asked whether a milestone can be linked to a task of another project, a milestone having a single date and no planned start or finish, with the options "No, tasks only" and "Yes, by its date": "No, tasks only (Recommended)", offered as "Linking a milestone, on either side, is refused."
- Asked, as the MCP server changes the plan only through proposals and a proposal accepts any change to a project's tasks, whether an AI agent can propose linking or unlinking two tasks, with the options "Yes, in proposals" and "No, read only": "Yes, in proposals (Recommended)", offered as "A proposal can hold a link or unlink change; it is approved by the project of the task it is made from, and the same role and read rules are checked when it is applied. read_plan shows the links."
- Asked in which project's audit log making or removing a link is recorded, with the options "Project it is made from" and "Both projects": "Project it is made from (Recommended)", offered as "Recorded only in the project of the task the person linked or unlinked from, as a blocker of another project's milestone is today."
- Asked what happens to the link and the red when one of two linked tasks is cancelled, with the options "Link stays, never red", "Link stays, compared as usual" and "Link is removed": "Link stays, never red (Recommended)", offered as "The link stays; a cancelled task is out of the plan, so neither task is red because of it."

The last answer also bears on the red; [SRC-304](SRC-304-linked-tasks-are-compared-by-their-planned-dates-.md) records that part.
