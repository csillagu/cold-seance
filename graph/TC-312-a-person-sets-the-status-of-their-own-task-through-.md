# TC-312: A person sets the status of their own task through the MCP server, and nothing more

Verifies [FR-235](FR-235-let-a-person-set-the-status-of-their-own-task-throu.md).

## Intent

Verify that a contributor, read-write member or admin sets the status of a task assigned to them through the MCP server without a proposal, and that the MCP server refuses, without a proposal, a task not assigned to the caller, a read-only caller, cancelling and reopening.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob`, `dave` and `erin`, each with an access token.
- Project `Apollo` created by `alice`, where `bob` has the contributor role, `dave` the read-write role and `erin` the read-only role.
- Tasks in `Apollo`, each not started unless stated: `A` assigned to `bob`; `B` assigned to `dave`; `C` assigned to `erin`; `D` assigned to `bob`, done; `E` assigned to `alice`; `F` assigned to `alice`.

## Procedure

Through the MCP server, each with the caller's own token:

1. `bob` sets `A` in progress.
2. `dave` sets `B` to done.
3. `alice` sets `F` on hold.
4. `dave` sets `E` in progress.
5. `erin` sets `C` in progress.
6. `bob` sets `D` in progress.
7. `bob` sets `A` to cancelled.
8. `alice` sets `F` to not started.

## Expected response

- Steps 1 to 3 succeed: `A` is in progress, `B` done and `F` on hold, and the audit log records each as made by its caller through the MCP server.
- Steps 4 to 8 are each refused.

## Negative assertions

- After the refused steps `E` and `C` are not started, `D` is done, `A` is in progress and `F` on hold.
- No proposal is created.

## Cleanup

Discard the test deployment.
