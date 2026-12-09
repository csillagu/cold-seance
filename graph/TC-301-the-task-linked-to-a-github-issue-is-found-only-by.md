# TC-301: The task linked to a GitHub issue is found only by a caller who can read its project

Verifies [FR-224](FR-224-let-the-mcp-server-find-the-task-linked-to-a-githu.md).

## Intent

Verify that the MCP server answers the task linked to a GitHub issue named by repository and number, and answers no task alike when the issue has none and when the caller cannot read the task's project.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `carol`, each with an access token.
- Project `Apollo` created by `alice`, where `carol` has no role; the repository `acme/widgets`, registered and approved for `Apollo`.
- Task `A` in `Apollo`, assigned to `acme/widgets` and linked to its issue 12. No task is linked to issue 13.

## Procedure

1. Through the MCP server, with `alice`'s token, find the task of issue 12 of `acme/widgets`.
2. The same for issue 13.
3. Through the MCP server, with `carol`'s token, find the task of issue 12 of `acme/widgets`.

## Expected response

- Step 1 answers `A`.
- Steps 2 and 3 each answer that there is no task, in the same way.

## Negative assertions

- Step 3 names nothing of `Apollo`.

## Cleanup

Discard the test deployment.
