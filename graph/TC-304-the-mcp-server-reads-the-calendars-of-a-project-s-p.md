# TC-304: The MCP server reads the calendars of a project's people, and of no one else

Verifies [FR-227](FR-227-let-the-mcp-server-read-the-calendars-of-the-global.md).

## Intent

Verify that the MCP server answers the global calendar and the own days off and absences of the people of a project the caller can read, narrowed to a date range when one is given, and refuses the calendar of someone the caller shares no project with.

## Inputs

- A fresh test deployment, first system admin `root`; the global calendar's weekend is Saturday and Sunday, and 2027-03-15 is a company holiday.
- Accounts `alice`, with an access token, `bob` and `carol`.
- Project `Apollo` created by `alice`, where `bob` has the read-only role. `carol` has no role in any project `alice` can read.
- `bob`'s own calendar has the day off 2027-03-10, and he has an absence from 2027-03-20 to 2027-03-22. `carol`'s own calendar has the day off 2027-03-11.

## Procedure

1. Through the MCP server, with `alice`'s token, read the calendars of the people of `Apollo`.
2. The same, from 2027-03-12 to 2027-03-31.
3. Through the MCP server, with `alice`'s token, read the calendar of `carol`, by username.

## Expected response

- Step 1 answers the weekend Saturday and Sunday and the company holiday 2027-03-15; `alice` with no day off and no absence; and `bob` with the day off 2027-03-10 and the absence from 2027-03-20 to 2027-03-22.
- Step 2 answers the same, except that `bob` has no day off.
- Step 3 is refused as forbidden, with the status code 403.

## Negative assertions

- No answer names `carol`'s day off.
- Nothing in any plan or calendar changes.

## Cleanup

Discard the test deployment.
