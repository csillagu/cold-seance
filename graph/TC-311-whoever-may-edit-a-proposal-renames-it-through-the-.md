# TC-311: Whoever may edit a proposal renames it through the MCP server and the REST API, as an edit

Verifies [FR-234](FR-234-let-whoever-may-edit-a-proposal-rename-it.md).

## Intent

Verify that a read-write member or admin of every project a waiting proposal changes may rename it through the MCP server and the REST API, that a rename restarts the proposal's 24 hours and asks for every part to be approved again, and that anyone else, or a proposal no longer waiting, is refused.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob` and `carol`, each with an access token.
- Projects `Apollo` and `Borealis` created by `alice`, where `bob` has the read-write role and `carol` the read-only role.
- Tasks `T` in `Apollo` and `B` in `Borealis`.
- Proposal `P`, created by `alice` through the MCP server, titled `Draft`, changing the titles of `T` and `B`; `Apollo`'s part of it approved by `alice`.

## Procedure

1. Read `P` through the REST API, noting when it was last edited.
2. Through the MCP server, with `bob`'s token, rename `P` to `Final`.
3. Read `P` through the REST API.
4. Through the REST API, with `carol`'s token, rename `P` to `Mine`.
5. Through the REST API, with `bob`'s token, remove `P`'s title.
6. Through the REST API, with `bob`'s token, reject `P`; then, through the MCP server, rename it to `Late`.

## Expected response

- Step 1 answers `P` titled `Draft`, with `Apollo`'s part approved.
- Step 3 answers `P` titled `Final`, waiting, last edited after the time step 1 answered, with no part approved.
- Step 4 is refused as forbidden, status code 403.
- After step 5, `P` has no title.
- The rename of step 6 is refused as a conflict, status code 409, saying the proposal was rejected.

## Negative assertions

- `T` and `B` keep their titles throughout.
- After steps 4 and 6, `P`'s title is what it was before each.

## Cleanup

Discard the test deployment.
