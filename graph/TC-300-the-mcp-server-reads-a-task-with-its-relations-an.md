# TC-300: The MCP server reads a task with its relations and its GitHub issue

Verifies [FR-223](FR-223-let-the-mcp-server-read-one-task-with-its-relation.md).

## Intent

Verify that reading one task through the MCP server gives its parent, its subtasks, the tasks that block it, the tasks it blocks and its GitHub issue, leaving out related tasks the caller cannot read.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `bob`, each with an access token.
- Project `Apollo` created by `alice`, where `bob` has the read-only role; project `Borealis` created by `bob`, where `alice` has no role.
- The repository `acme/widgets`, registered and approved for `Apollo`.
- In `Apollo`: task `P`; task `A`, a subtask of `P`, assigned to `acme/widgets` and linked to its issue 12; task `A1`, a subtask of `A`; tasks `B` and `C`. `A` is blocked by `B` and by `M`, a fixed-date milestone of `Borealis`; `C` is blocked by `A`.

## Procedure

1. Through the MCP server, with `bob`'s token, read `A`.
2. Through the MCP server, with `alice`'s token, read `A`.

## Expected response

- Step 1 answers `A` with parent `P`, subtask `A1`, blocked by `B` and `M`, blocking `C`, and issue 12 of `acme/widgets`.
- Step 2 answers the same, without `M`.

## Negative assertions

- Step 2 names nothing of `Borealis`.
- Nothing in any plan changes.

## Cleanup

Discard the test deployment.
