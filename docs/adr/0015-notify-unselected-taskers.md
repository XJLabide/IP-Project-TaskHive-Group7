---
status: accepted
---

# Notify applicants when the Poster fills the task

Selecting one Tasker opens the 24-hour payment hold and tells every other applicant that the Poster chose someone else. Their bids or requests stay `SUBMITTED` (ADR-0006), so a hold that expires and reopens the task returns them to the same pending pool. The Tasker surfaces instead render a still-submitted application on a task that already left `OPEN` as "Not selected" rather than "Applied". The inbox event is `application.not_selected`, created once per distinct applicant; email delivery follows the existing verified-email gate.

The Tasker who was selected and then released by an expired hold is told that the task reopened and their application is pending again (`application.reopened`), so the pair of events reads as one story instead of a silent reversal.

The "Not selected" state is display-only. Writing `REJECTED` to the database would make `canApply` refuse that Tasker a second application even after the task reopens, which the lifecycle does not intend.
