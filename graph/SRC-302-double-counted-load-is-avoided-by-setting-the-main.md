---
certainty: verified
source: design session
evidence: design session 2026-12-09; GitHub issue 286
---

# SRC-302: Double-counted load is avoided by setting the main project's load to 0 by hand

When the same people are assigned to a main project's task and to the task it is linked to in a delegated project, their load would be counted twice. People avoid that by setting the load of the main project's task to 0 by hand. The tool does not do it for them.

As received, in the design session of 2026-12-09. Claude had asked whether the main project's task should count as a placeholder with no load once linked, or carry load until the detailed plan exists. The owner answered: "Regarding double load, people can manually set the load to 0 on the parent tasks."

"The parent tasks" is read as the main project's tasks that are linked to a delegated project's task.
