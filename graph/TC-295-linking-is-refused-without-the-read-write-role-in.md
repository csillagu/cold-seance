# TC-295: Linking and unlinking are refused without the read-write role in one's own project or read access to the other

Verifies [FR-219](FR-219-require-write-access-in-one-s-own-project-and-rea.md).

## Intent

Verify that making or removing a link is refused from someone without the read-write role in the project of the task they link or unlink from, and from someone who cannot read the other task's project, and that someone with both makes a link without the other project agreeing.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob`, `dave` and `erin`.
- Project `Apollo` created by `alice`, where `dave` has the read-only role and `erin` the read-write role; project `Borealis` created by `bob`, where `alice` and `dave` have the read-only role. `erin` has no role in `Borealis`, and `bob` none in `Apollo`.
- Task `A1` in `Apollo`; task `B1` in `Borealis`.

## Procedure

1. As `dave`, through the REST API, try to link `A1` to `B1`.
2. As `erin`, try to link `A1` to `B1`.
3. As `alice`, link `A1` to `B1`.
4. As `dave`, try to remove `A1`'s link.
5. As `erin`, try to remove `A1`'s link.
6. As `bob`, try to remove `B1`'s link.
7. As `alice`, read `A1`'s link.

## Expected response

- Step 1 is refused as forbidden by `dave`'s role.
- Step 2 is refused, telling `erin` that `Borealis` is not visible to her.
- Step 3 succeeds, with no step taken by `bob` or anyone else in `Borealis`.
- Step 4 is refused as forbidden by `dave`'s role.
- Step 5 is refused, telling `erin` that `Borealis` is not visible to her.
- Step 6 is refused, telling `bob` that `Apollo` is not visible to him.
- Step 7 answers that `A1` is linked to `B1`.

## Negative assertions

- Steps 1, 2, 4, 5 and 6 record nothing in either project's audit log.

## Cleanup

Discard the test deployment.
