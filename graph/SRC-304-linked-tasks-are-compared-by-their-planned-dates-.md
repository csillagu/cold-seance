---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 288
---

# SRC-304: Linked tasks are compared by their planned dates, a date against none is a mismatch, and the red shows only to readers of both projects

Two linked tasks are compared by their planned start and planned finish, the dates the scheduler sets and the Gantt draws, not by the dates they were actually started or finished. A task that has a planned date where the other has none mismatches it on that date; two tasks that both have none there do not. The red, and the link, are shown only to someone who can read both tasks' projects. While one of the two tasks is cancelled, neither is red because of the link.

As received, in the design session of 2026-12-09, recorded in issue #288, after Claude reported that [SRC-301](SRC-301-linked-tasks-whose-dates-mismatch-are-both-red.md) says both starts and finishes are compared, and not which dates or for whom:

- Asked which dates are compared, a task having planned start and finish (what the scheduler sets and the Gantt draws) and actual start and finish (recorded when it is started or finished), with the options "Planned dates" and "Actual, else planned": "Planned dates (Recommended)", offered as "Compare the planned start and planned finish of the two tasks, the dates the Gantt draws."
- Asked whether the two tasks are red when one of them has no planned dates (an unscheduled task), with the options "Not red" and "Red": "Red", offered as "One having a date and the other none counts as a mismatch."
- Asked who sees the red on a linked task, as someone may read one task's project and not the other's, with the options "Readers of both projects" and "Every reader of the task": "Readers of both projects (Recommended)", offered as "Like cross-project violations today (FR-059): the red and the link show only to someone who can read both projects."
- Asked what happens to the link and the red when one of two linked tasks is cancelled: "Link stays, never red (Recommended)", offered as "The link stays; a cancelled task is out of the plan, so neither task is red because of it."

- Asked, as a follow-up, whether two linked tasks are red when both have no planned start, or both no planned finish, with the options "Not red" and "Red": "Not red (Recommended)", offered as "Neither has a date there, so the dates do not differ; two unscheduled linked tasks are not red."
