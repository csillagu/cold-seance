# TC-299: A person's work is listed in four overlapping groups, only from projects the caller can read

Verifies [FR-222](FR-222-let-the-mcp-server-list-a-person-s-work-in-four-gr.md).

## Intent

Verify that the MCP server lists the tasks a person is assigned to as overdue, in progress, starting soon and blocked, a task in every group it fits, leaves out tasks that fit none, honours the number of days the caller chooses, and lists another person's tasks only from projects the caller can read.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `bob`, each with an access token. Dates below are counted from the day `D` the test runs, on a calendar with no days off.
- Project `Apollo` created by `alice`, where `bob` has the read-write role; project `Borealis` created by `bob`, where `alice` has no role.
- In `Apollo`, assigned to `bob`:
  - `T1`: in progress, planned from `D-5` to `D+5`;
  - `T2`: not started, planned from `D-2` to `D+3`;
  - `T3`: in progress, planned from `D-6` to `D-1`;
  - `T4`: not started, planned from `D+3` to `D+4`;
  - `T5`: not started, planned from `D+10` to `D+11`;
  - `T6`: not started, unscheduled, blocked by `T7`;
  - `T8`: not started, unscheduled;
  - `T9`: done, planned from `D-6` to `D-3`.
- In `Apollo`, `T7`: not started, unscheduled, assigned to `alice`.
- In `Borealis`, `B1`: in progress, assigned to `bob`.

## Procedure

1. Through the MCP server, with `alice`'s token, list `bob`'s work, choosing no number of days for starting soon, so that the default of 7 applies.
2. The same, choosing 14 days for starting soon.
3. Through the MCP server, with `bob`'s token, list the caller's own work.

## Expected response

- Step 1: overdue holds `T2` and `T3`; in progress holds `T1` and `T3`; starting soon holds `T4`; blocked holds `T6`, naming `T7` as its blocker.
- Step 2: as step 1, with `T5` also in starting soon.
- Step 3: as step 1, with `B1` also in progress.

## Negative assertions

- Steps 1 and 2 do not list `B1`; no step lists `T7` as `bob`'s, `T8` or `T9`, and step 1 does not list `T5`.
- Nothing in any plan changes.

## Cleanup

Discard the test deployment.
