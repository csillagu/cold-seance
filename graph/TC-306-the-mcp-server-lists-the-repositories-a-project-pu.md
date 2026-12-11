# TC-306: The MCP server lists the repositories a project pulls issues from

Verifies [FR-229](FR-229-let-the-mcp-server-list-the-repositories-a-project-.md).

## Intent

Verify that the MCP server lists, for a project the caller can read, the repositories it pulls issues from with their ids, owners and names, and nothing of a project the caller cannot read.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `carol`, each with an access token.
- Project `Apollo` created by `alice`, where `carol` has no role.
- The repositories `acme/widgets` and `acme/gadgets` registered; `acme/widgets` approved for `Apollo`; `acme/gadgets` requested for `Apollo` and not yet approved.

## Procedure

1. Through the MCP server, with `alice`'s token, list the repositories of `Apollo`.
2. The same with `carol`'s token.

## Expected response

- Step 1 answers `acme/widgets` alone, with its id, the owner `acme` and the name `widgets`; its id is the one a proposal assigning it to a task names.
- Step 2 is refused as the project not being visible to her: status code 403, named `Not Visible`.

## Negative assertions

- Step 1 does not list `acme/gadgets`.
- Step 2 names no repository.

## Cleanup

Discard the test deployment.
