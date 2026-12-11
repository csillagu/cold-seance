# TC-305: A person's calendar and absences are read by those who share a project with them, and by no one else

Verifies [FR-228](FR-228-let-those-who-share-a-project-with-a-person-read-t.md).

## Intent

Verify that someone who can read a project a person can read may read that person's own calendar and absences through the REST API, without being able to change them, and that someone who shares no project with them may not read them.

## Inputs

- A fresh test deployment, first system admin `root`; accounts `alice`, `bob` and `carol`, `bob` and `carol` each with an access token.
- Project `Apollo` created by `alice`, where `bob` has the read-only role. `carol` has no role in `Apollo` or in any other project `alice` can read.
- `alice`'s own calendar has the day off 2027-03-10, and she has an absence from 2027-03-20 to 2027-03-22.

## Procedure

1. Through the REST API, with `bob`'s token, read `alice`'s own calendar and her absences.
2. The same with `carol`'s token.
3. Through the REST API, with `bob`'s token, add the day off 2027-03-11 to `alice`'s own calendar.

## Expected response

- Step 1 answers the day off 2027-03-10 and the absence from 2027-03-20 to 2027-03-22.
- Steps 2 and 3 are each refused with 403.

## Negative assertions

- Step 2's refusal names no date of `alice`'s.
- `alice`'s calendar still has only the day off 2027-03-10.

## Cleanup

Discard the test deployment.
