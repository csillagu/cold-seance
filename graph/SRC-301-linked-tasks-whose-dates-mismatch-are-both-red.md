---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 286
---

# SRC-301: Linked tasks whose dates mismatch are both red

When the dates of a main project's task and the task it is linked to in a delegated project mismatch, both tasks are shown in red. Both the start and the finish are compared. Showing red is all that happens: no one is notified, and someone moving a linked task whose other side has already started is not warned before saving.

As received, in the design session of 2026-12-09. Claude had asked what happens when the dates of two linked tasks differ, offering: nothing; the gap is shown on both tasks; or it turns red and both projects' admins get notified, as with shared milestones. The owner then raised a concern about the start moving: "My concern is the starting time moving tbh. Then what? Like if the start time of the main project moves, but the ui people have already started to work?" After Claude's answer, the owner chose: "Okay, actually, your original idea on just making BOTH red if they mismatch sounds pretty good to me."

Asked later in the same session:

- Which dates are compared for a mismatch, start, finish or both: "both start and finish".
- Whether the admins of both projects are notified of a mismatch: "only shown red".
- Whether the person moving a linked task whose other side has already started is warned before saving: "no, showing red os enough".

"Os" is read as "is".
