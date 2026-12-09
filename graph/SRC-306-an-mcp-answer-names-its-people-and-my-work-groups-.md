---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 289
---

# SRC-306: Every MCP answer gives the usernames of the people in it, and a person's work lists four overlapping groups

Each answer of the MCP server that names people by account id also gives the username of each of them. A person's work, read through the MCP server, lists their tasks in four groups, and a task is listed in every group it fits:

- overdue: its planned finish has passed, or it is not started and its planned start has passed;
- in progress;
- starting soon: not started, with its planned start within a number of days from today that the caller chooses, 7 when the caller does not choose;
- blocked: at least one of its blockers is neither done nor cancelled.

A task that fits none of the four groups, such as one with no dates or one that starts later, is left out. Asked for another person's work, the caller sees only that person's tasks in projects the caller can read.

As received, in the design session of 2026-12-09, for issue #289, after the MCP review recorded in [SRC-305](SRC-305-an-mcp-agent-can-find-who-it-is-people-s-names-and.md):

- Asked how an agent should learn people's usernames, with the options "People map per answer", "Separate lookup tool" and "Username beside each id": "People map per answer (Recommended)", offered as "Every MCP answer that contains account ids also carries `people: { <accountId>: <username> }` for each id in it. Tasks, notifications and proposals keep the REST shape, and the agent needs no extra call."
- Asked how far ahead "starting soon" looks, with the options "Next 7 calendar days", "Next 5 working days", "Next 14 calendar days" and "Caller chooses, default 7": "Caller chooses, default 7", offered as "A `days` argument, 7 when it is not given."
- Asked what counts as overdue, done and cancelled tasks never being overdue, with the options "Finish has passed" and "Finish or start passed": "Finish or start passed", offered as "As above, and also a not-started task whose planned start is before today."
- Asked whether a task can be in more than one group and what happens to open tasks that fit no group: "One group, no date: noone cares". Asked then which group wins when a task fits several: "nono sorry, it can go to multiple groups too." Asked what happens to an open task that has dates but fits no group: "Leave everything not in progress out", and, asked to confirm what that meant: "I meant that the future/no date tasks should not ne included unless they are in progress".
- Asked which of another person's tasks the caller may see, with the options "Only in projects caller reads", "Only if caller is project admin" and "Own work only": "Only in projects caller reads (Recommended)", offered as "Any caller may ask about anyone, but sees only the tasks of projects the caller can read, as with every other read."
- Asked when a task is blocked, a cancelled blocker's own blockers being passed on already ([FR-128](FR-128-pass-a-cancelled-task-s-blockers-on-to-the-tasks-i.md)), with the options "A blocker not done" and "Any blocker at all": "A blocker not done (Recommended)", offered as "Blocked while at least one of its blockers is neither done nor cancelled. The blockers named are those, among the ones the caller can read."

Not stated: whether "today" is counted by calendar days or working days for "starting soon"; the option chosen speaks of days.
