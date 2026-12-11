---
certainty: verified
source: design session
evidence: design session 2026-12-11; GitHub issue 290
---

# SRC-310: A person's own calendar and absences are read by those who share a project with them

Anyone who can read a project the person can read may read that person's own calendar of days off and their absences, as they may read the person's capacity. This holds through the UI, the REST API and the MCP server alike.

As received, in the design session of 2026-12-11, for issue #290, after the MCP review recorded in [SRC-308](SRC-308-an-mcp-agent-can-make-proposals-that-will-not-be-r.md). Claude reported that a task's refused dates are the weekend, company holidays and its assignees' own days off, that absences only turn a task red, and that only the person and system admins could read someone's own days off and absences. Asked what an AI agent may read over MCP about those days off, with the options "Non-working days only", "Full calendars to co-readers", "Both" and "Global calendar only", the owner chose "Full calendars to co-readers", offered as "Anyone who can read a project the person can read may read that person's personal days off and absences, as with capacity today. This holds on every channel: REST, UI and MCP."
