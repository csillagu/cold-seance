# TC-298: An MCP answer gives the username of each person it names, and of no one else

Verifies [FR-221](FR-221-give-the-username-of-each-person-an-mcp-answer-nam.md).

## Intent

Verify that an answer of the MCP server that names people by account id gives the username of each of them, and of nobody it does not name.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` (with an access token), `bob`, `carol` and `dave`.
- Project `Apollo` created by `alice`, where `bob`, `carol` and `dave` have the read-write role.
- Task `A` in `Apollo`, with the eligibility `bob OR carol` and `bob` assigned.

## Procedure

1. Through the MCP server, with `alice`'s token, read `Apollo`'s plan.
2. Through the MCP server, with `alice`'s token, create a proposal that renames `A`.

## Expected response

- The answer of step 1 gives the usernames `bob` and `carol` beside their account ids.
- The answer of step 2 gives the username `alice` beside the account id that created the proposal.

## Negative assertions

- Neither answer gives `dave`'s username or account id.

## Cleanup

Discard the test deployment.
