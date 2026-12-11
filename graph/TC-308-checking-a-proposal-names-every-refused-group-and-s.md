# TC-308: Checking a proposal names every refused group, previews the rest, and stores nothing

Verifies [FR-231](FR-231-let-the-mcp-server-check-a-proposal-without-storing.md).

## Intent

Verify that checking a proposal through the MCP server refuses what creating it would refuse, otherwise names every group that would be refused, with why, answers the preview and new red flags of the other groups, and stores nothing.

## Inputs

- A fresh test deployment, first system admin `root`; the global calendar's weekend is Saturday and Sunday.
- Accounts `alice` and `bob`, each with an access token.
- Project `Apollo` created by `alice`, where `bob` has the read-only role.
- Tasks `T`, planned start 2027-03-01, 1 working day, and `U`, title `U`, in `Apollo`.
- Groups:
  - `G1`: set `T`'s planned start to 2027-03-06, a Saturday;
  - `G2`: set `U`'s title to `U2`;
  - `G3`: create a task titled `New` in `Apollo`, planned start 2027-03-08, 1 working day;
  - `G4`: cancel `U`, and set `U`'s status to in progress.

## Procedure

1. Through the MCP server, with `alice`'s token, check a proposal of `G1`, `G2`, `G3` and `G4`.
2. Through the MCP server, with `bob`'s token, check a proposal of `G2`.
3. Through the REST API, list `Apollo`'s proposals, read `T` and `U`, read `Apollo`'s audit log, and read `alice`'s notifications.

## Expected response

- Step 1 names group 1 as refused, by its change 1, saying that 2027-03-06 is not a working day of `T`, and group 4 as refused, by its change 2, saying that a cancelled task's status cannot be set.
- Its preview has `U`'s title going from `U` to `U2` and the new task `New` on 2027-03-08.
- Step 2 is refused as forbidden, status code 403, with the message creating that proposal gives `bob`: only the project's read-write members and admins can create a proposal that changes it.

## Negative assertions

- Step 1's preview has no difference of `T`, and `U` is not cancelled in it.
- Step 3 lists no proposal; `T` still starts on 2027-03-01 and `U` is titled `U` and not cancelled; the audit log and `alice`'s notifications have nothing from steps 1 and 2.

## Cleanup

Discard the test deployment.
