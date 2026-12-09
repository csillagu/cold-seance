# TC-294: Linked tasks are red while their planned dates differ, to readers of both projects, with no notification

Verifies [FR-218](FR-218-show-both-linked-tasks-in-red-while-they-mismatch.md).

## Intent

Verify that two linked tasks both read as red, each in its own project, while their planned starts or planned finishes differ, a planned date differing from none; that they are not red while their dates agree or while either is cancelled; that the link and its red are shown only to someone who can read both projects; and that no notification is sent of the mismatch.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob` and `carol`.
- Project `Apollo` created by `alice`, where `carol` has the read-write role; project `Borealis` created by `bob`, where `alice` has the read-only role and `carol` has no role. `alice` is subscribed to `Apollo` and to `Borealis`.
- In `Apollo`: task `A1`, starting on 2027-03-01 with a duration of 5 working days; tasks `A2` and `A3`, unscheduled. In `Borealis`: task `B1`, starting on 2027-03-01 with a duration of 5 working days; task `B2`, starting on 2027-03-01 with a duration of 5 working days; task `B3`, unscheduled. Nobody is assigned to any of them.
- Links, made by `alice` through the REST API: `A1` to `B1`, `A2` to `B2`, `A3` to `B3`.

## Procedure

1. As `alice`, read the links of every task of `Apollo`, and of every task of `Borealis`.
2. As `alice`, set `A1` to start on 2027-03-08.
3. As `alice`, read `A1`'s link and `B1`'s link; as `carol`, read `A1`'s link.
4. As `bob`, set `B1` to start on 2027-03-08.
5. As `alice`, read `A1`'s link and `B1`'s link.
6. As `alice`, set `A1` to start on 2027-03-15; as `bob`, cancel `B1`.
7. As `alice`, read `A1`'s link and `B1`'s link.
8. As `alice`, read her notifications.

## Expected response

- Step 1: `A1`'s and `B1`'s links are not red; `A2`'s and `B2`'s are red; `A3`'s and `B3`'s are not red.
- Step 2 succeeds as any save does.
- Step 3: `A1`'s and `B1`'s links are both red; to `carol`, `A1` is linked to no task.
- Step 5: neither link is red.
- Step 7: both links are still there, and neither is red.
- Step 8: none of `alice`'s notifications is about the link or its mismatch.

## Negative assertions

- No red flag is raised in `Apollo` or `Borealis` by steps 2 to 6.
- Step 2 and step 4 answer no warning about the link.

## Cleanup

Discard the test deployment.
