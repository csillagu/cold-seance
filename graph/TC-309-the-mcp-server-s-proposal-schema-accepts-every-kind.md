# TC-309: The MCP server's proposal schema accepts every kind of change, and rejects a malformed one

Verifies [FR-232](FR-232-describe-every-change-a-proposal-can-hold-in-the-mc.md).

## Intent

Verify that the input schema the MCP server gives for creating and for checking a proposal describes every kind of change a proposal can hold, so that a client's validator accepts each well-formed change and rejects a malformed one.

## Inputs

- A fresh test deployment, first system admin `root`; account `alice` with an access token.
- A JSON Schema validator, run by the test, outside the tool.
- A group with one change of each kind a proposal can hold, each with what its kind has: create a task, change a task's fields, set its parent, add a blocker, remove a blocker, set its status, cancel it, assign a repository, link it to a task of another project, and remove that link; tasks named by made-up ids or by the key of the task the group creates.
- Malformed changes: a set-status change without a status; a change of a task's fields with a field a task does not have, `actualStart`; a change of a kind no proposal holds, `move-task`.
- Malformed proposals: one with no group; one with a group with no change.

## Procedure

1. Through the MCP server, with `alice`'s token, list the tools, and take the input schemas of the tool that creates a proposal and of the tool that checks one.
2. Validate, against each schema, the proposal of the well-formed group.
3. Validate, against each schema, a proposal of each malformed change on its own, and each malformed proposal.

## Expected response

- Step 2: each schema accepts the proposal.
- Step 3: each schema rejects each of the five.

## Negative assertions

- No schema of another tool is taken for these: the two are the tools' own input schemas.

## Cleanup

Discard the test deployment.
