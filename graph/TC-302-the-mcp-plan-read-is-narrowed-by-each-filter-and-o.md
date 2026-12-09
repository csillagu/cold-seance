# TC-302: The MCP plan read is narrowed by each filter, and opens a saved view across its projects

Verifies [FR-225](FR-225-let-the-mcp-server-read-a-project-or-a-saved-view-.md).

## Intent

Verify that reading a plan through the MCP server keeps only the tasks each filter matches, for a project and for a saved view spanning several projects, and refuses a project and a view given together.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` (with an access token) and `bob`.
- Projects `Apollo` and `Borealis`, both created by `alice`, where `bob` has the read-write role.
- In `Apollo`: `A1`, in progress, assigned to `alice`, planned from 2027-03-01 to 2027-03-05; `A2`, not started, assigned to `bob`, planned from 2027-03-08 to 2027-03-12; `A3`, not started, unassigned, unscheduled.
- `A2` is blocked by `A1`.
- In `Borealis`: `B1`, in progress, assigned to `alice`, unscheduled.
- A personal saved view `V` of `alice`, of `Apollo` and `Borealis`, whose filter keeps tasks in progress.

## Procedure

Through the MCP server, with `alice`'s token, read:

1. `Apollo`, with the assignee being the caller.
2. `Apollo`, with the assignee `bob`.
3. `Apollo`, with the status not started.
4. `Apollo`, with the range 2027-03-04 to 2027-03-07.
5. `Apollo`, unscheduled only.
6. The view `V`.
7. The view `V`, unscheduled only.
8. `Apollo` and the view `V` together.

## Expected response

- Step 1 keeps `A1`; step 2 `A2`; step 3 `A2` and `A3`; step 4 `A1`; step 5 `A3`; step 6 `A1` and `B1`; step 7 `B1`.
- Each answer gives the relations of exactly the tasks it keeps: step 2's gives `A2` as blocked by `A1`; step 1's gives `A1` blocked by nothing.
- Step 8 is refused, answering no plan.

## Negative assertions

- No answer holds a task it does not keep, nor the relations or the link of such a task.
- No step changes anything in the plan.

## Cleanup

Discard the test deployment.
