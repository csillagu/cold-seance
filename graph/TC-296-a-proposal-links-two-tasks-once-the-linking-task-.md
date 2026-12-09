# TC-296: A proposal links two tasks once the linking task's project approves it

Verifies [FR-205](FR-205-accept-any-change-to-a-project-s-tasks-in-a-propos.md).

## Intent

Verify that a proposal can hold linking a task to a task of another project, that the change belongs to the linking task's project alone, and that the link is made only once that project approves its part.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `bob`.
- Project `Apollo` created by `alice`; project `Borealis` created by `bob`, where `alice` has the read-only role.
- Task `A1` in `Apollo`; task `B1` in `Borealis`.
- A personal access token of `alice`.

## Procedure

1. Through the MCP server, with `alice`'s token, create a proposal of one group holding one change: link `A1` to `B1`.
2. Through the MCP server, read `Apollo`'s plan.
3. As `alice`, through the REST API, approve `Apollo`'s part of the proposal.
4. Through the MCP server, read `Apollo`'s plan, and read the proposal.

## Expected response

- Step 1 creates the proposal; the projects it changes are `Apollo` alone.
- Step 2 answers `A1` linked to no task.
- Step 3 succeeds.
- Step 4 answers `A1` linked to `B1` of `Borealis`, and the proposal as approved.

## Negative assertions

- Nothing in `Borealis`'s plan changes, and `Borealis` is asked for no approval.

## Cleanup

Discard the test deployment.
