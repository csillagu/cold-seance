# TC-303: A project search through the MCP server finds only readable projects whose name holds the text

Verifies [FR-226](FR-226-let-the-mcp-server-search-projects-by-part-of-thei.md).

## Intent

Verify that the MCP server finds the projects the caller can read whose name contains the search text, whatever its case, as the REST API's project search does.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` (with an access token) and `bob`.
- Projects `Apollo` and `Mission apollonia` created by `alice`; project `Apollo secrets` and `Borealis` created by `bob`, where `alice` has no role.

## Procedure

1. Through the MCP server, with `alice`'s token, search projects for `APOL`.
2. Through the REST API, with `alice`'s token, search projects for `APOL`.

## Expected response

- Step 1 answers `Apollo` and `Mission apollonia`, as step 2 does.

## Negative assertions

- Step 1 does not answer `Apollo secrets` or `Borealis`.

## Cleanup

Discard the test deployment.
