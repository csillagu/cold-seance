# TC-307: The MCP server lists and reads proposals with their status, preview and conflicts

Verifies [FR-230](FR-230-let-the-mcp-server-list-and-read-proposals-with-the.md).

## Intent

Verify that the MCP server lists the caller's own proposals and a project's proposals narrowed by status, and reads one with its status, approvals, preview and conflicts, refusing a caller who may not read it.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob` and `carol`, each with an access token.
- Project `Apollo` created by `alice`, where `bob` has the read-write role and `carol` none.
- Task `T` in `Apollo`, description `old`.
- Proposal `P1`, created by `alice` through the MCP server: change `T`'s description to `new`.
- Proposal `P2`, created by `bob` through the REST API: change `T`'s title to `T2`.
- Proposal `P3`, created by `alice` through the REST API, changing `T`'s description to `other`, then rejected by `bob`.

## Procedure

1. Through the MCP server, with `alice`'s token, list her own proposals.
2. Through the MCP server, with `alice`'s token, list the proposals of `Apollo` that wait for review.
3. Through the MCP server, with `alice`'s token, read `P1`.
4. Through the REST API, with `bob`'s token, change `T`'s description to `bob's`.
5. Through the MCP server, with `alice`'s token, read `P1` again.
6. Through the MCP server, with `carol`'s token, read `P1`.

## Expected response

- Step 1 answers `P1`, waiting, and `P3`, rejected.
- Step 2 answers `P1` and `P2`.
- Step 3 answers `P1` waiting, with no approval, a preview in which `T`'s description goes from `old` to `new`, and no conflict.
- Step 5 answers `P1` with one conflict: its change of `T`, whose description someone else edited.
- Step 6 is refused as the project not being visible to her: status code 403, named `Not Visible`.

## Negative assertions

- Step 1 does not list `P2`; step 2 does not list `P3`.
- Step 6's refusal names nothing of `P1`.
- Reading changes nothing: `T`'s description is still `bob's` after step 6, and every proposal keeps its status.

## Cleanup

Discard the test deployment.
