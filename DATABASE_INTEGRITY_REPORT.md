# Phase 11 database integrity report

| Check | Result | Evidence |
| --- | --- | --- |
| Local MongoDB schema | PASS | All 13 expected collections and declared index checks passed. The strict guest phone validator was present. |
| Local inventory and references | PASS | 20 provisional rooms and two inactive demo rooms. The read-only report found zero duplicate room numbers, invalid values, orphan references or allocations, overlapping allocations and expired hold allocations. |
| Local preservation | PASS | Before and after read-only fingerprints matched for business collections and the existing administrator. The digest excluded transient rate limits, OTP challenges and session revocations. |
| Atlas TLS and role scope | PASS | SRV and DNS, TLS-authenticated ping, selected database and read access passed. `atlasAdmin` was absent and the exact `readWrite` scope for `grand_hotel_chaman` passed. |
| Atlas schema | PASS | 13 expected collections, all 34 expected indexes and strict guest validator verified. No unexpected collection. |
| Atlas data preservation | PASS for audit scope | Atlas access was read-only. The live public responses reported one room and zero services. Unrelated cloud records, administrator credentials and private guest data were outside the audit. |
| Allocation, uniqueness and integrity with populated bookings | PASS in fixtures | Isolated tests exercised concurrent and boundary-date allocation, booking and payment references, expired holds, idempotency and payment transitions. Production record-level integrity remains unverified. |

The local and cloud application databases remained separate. Test fixtures ran against uniquely named local databases. The approved permanent Atlas IPv4 allowlist remains an operational exposure of the deployed portfolio site. No Atlas settings were changed during this audit.
