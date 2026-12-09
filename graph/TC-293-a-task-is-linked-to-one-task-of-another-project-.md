# TC-293: A task is linked to one task of another project, the link changes nothing there, and either side removes it

Verifies [FR-217](FR-217-let-a-task-be-linked-to-one-task-of-another-proj.md).

## Intent

Verify that a task can be linked to one task of another project and to no second one, that a milestone cannot be linked, that moving or finishing the linking task changes nothing in the other project, that the link can be removed from the other task, and that each change is recorded only in the audit log of the project it was made from.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice` and `bob`.
- Project `Apollo` created by `alice`, where `bob` has the read-only role; project `Borealis` created by `bob`, where `alice` has the read-only role.
- Tasks `A1`, `A2` and `A3` in `Apollo`; tasks `B1` and `B2` and a fixed-date milestone `M`, pinned to 2027-03-12, in `Borealis`. `A1` and `B1` each start on 2027-03-01 with a duration of 5 working days; `A2`, `A3` and `B2` are unscheduled. Nobody is assigned to any of them.

## Procedure

1. As `alice`, through the REST API, link `A1` to `B1`.
2. As `bob`, read `B1`'s link.
3. As `alice`, try to link `A2` to `B1`.
4. As `alice`, try to link `A1` to `B2`.
5. As `alice`, try to link `A2` to `M`.
6. As `alice`, try to link `A2` to `A3`, a task of its own project.
7. As `alice`, set `A1` to start on 2027-03-08.
8. As `alice`, start `A1` and then finish it.
9. As `bob`, read `B1`.
10. As `bob`, remove `B1`'s link.
11. As `alice`, read `A1`'s link.
12. As `root`, read the audit logs of `Apollo` and `Borealis`.

## Expected response

- Step 1 succeeds.
- Step 2 answers that `B1` is linked to `A1` of `Apollo`.
- Step 3 is refused because `B1` is linked already; step 4 because `A1` is linked already; step 5 because `M` is a milestone; step 6 because `A3` is of `A2`'s own project. No link is made by any of them.
- Step 9 answers `B1` as it was before step 7: starting on 2027-03-01, finishing on 2027-03-05, not started.
- Step 10 succeeds.
- Step 11 answers that `A1` is linked to no task.
- `Apollo`'s audit log holds the link made in step 1 and not its removal; `Borealis`'s holds the removal made in step 10 and not the link.

## Negative assertions

- No task, relation, date or status in `Borealis` changes through steps 1 to 8.

## Cleanup

Discard the test deployment.
