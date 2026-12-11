# TC-310: A proposal's title is kept, answered and shown, and an untitled one is named by its creator and projects

Verifies [FR-233](FR-233-let-a-proposal-carry-a-title-and-name-it-by-it.md).

## Intent

Verify that a title given to a proposal when it is created, through the REST API or the MCP server, is answered whenever the proposal is read and names it in the UI, and that a proposal with no title is named by who created it and the projects it changes.

## Inputs

- A fresh test deployment, first system admin `root`; account `alice`, with an access token.
- Projects `Apollo` and `Borealis` created by `alice`; task `T` in `Apollo` and task `B` in `Borealis`.

## Procedure

1. Through the REST API, create a proposal titled `Move T` that changes `T`'s title to `T1`.
2. Through the MCP server, create a proposal titled `Tidy up` that changes `T`'s title to `T2`.
3. Through the MCP server, create a proposal with no title that changes the titles of `T` and `B`.
4. Read each proposal through the REST API and through the MCP server.
5. In the UI, signed in as `alice`, open `Apollo`'s proposals, then each proposal.

## Expected response

- Step 4 answers the titles `Move T` and `Tidy up`, and the title `null` for the third proposal, through both.
- Step 5 names the first two proposals `Move T` and `Tidy up`, in the list and on their pages, and the third `Proposal by alice for Apollo and Borealis`.

## Negative assertions

- No proposal is named in the UI by the time it was created alone.
- Reading the proposals changes none of them: each is still waiting, with no approval.

## Cleanup

Discard the test deployment.
