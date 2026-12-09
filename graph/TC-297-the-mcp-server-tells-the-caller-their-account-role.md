# TC-297: The MCP server tells the caller their account, their roles and where they can propose

Verifies [FR-220](FR-220-let-the-mcp-server-tell-the-caller-who-they-are.md).

## Intent

Verify that the MCP server answers the caller's own account, their role in each project they can read, whether held directly or through a group, and whether they can create a proposal in each.

## Inputs

- A fresh test deployment, first system admin `root`; account `alice`, with an access token, and account `bob`.
- Project `Apollo` created by `alice`; project `Borealis` created by `bob`, where the group `Readers`, of which `alice` is a member, has the read-only role; project `Cosmos` created by `bob`, where `alice` has no role.

## Procedure

1. Through the MCP server, with `alice`'s token, ask who the caller is.

## Expected response

- The answer gives `alice`'s account id, the username `alice`, and that she is not a system admin.
- It lists `Apollo` with the admin role, where she can create a proposal, and `Borealis` with the read-only role, where she cannot.

## Negative assertions

- `Cosmos` is not listed.
- Nothing in any plan changes.

## Cleanup

Discard the test deployment.
