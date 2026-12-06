# Database integrity report

Phase 5 reran the read-only audit. The approved local database still has one administrator, 22 room records including both inactive legacy rooms, six services, and no guest, booking, payment or enquiry records. All 13 collection index checks passed. The duplicate, amount, reference and allocation checks reported zero anomalies in the measured data.

Room-night exclusivity uses an atomic MongoDB write on the physical room document with an overlap predicate. The pre-existing unique indexes cover room number, booking request identity and applicable payment references. The isolated contention tests exercised that storage model.

Read-only check on the authorized MongoDB standalone instance at port 27017. The target database was `grand_hotel_chaman`. `node scripts/audit-local.js` checked schemas, declared indexes, relationships and selected values without displaying credentials or modifying stored records.

| Area | Observed | Result |
| --- | --- | --- |
| Collections and model indexes | All 13 expected collections present. No missing declared indexes. Strict guest phone validator present. | PASS |
| Inventory | 10 provisional AC at 59,900 paise and 10 provisional Non-AC at 49,900 paise, capacity two each. Both legacy demo rooms inactive and retained. | PASS |
| References and allocations | Zero measured broken references, orphan allocations, overlaps, expired hold allocations or duplicate room numbers. Room-night ownership is embedded on physical room records. | PASS |
| Counts | One administrator, 22 room records and six services. No guests, bookings, payments or enquiries in the main local database at inspection. | PASS |
| Sampled amounts and states | No invalid room, booking or payment values returned by the targeted queries. Historical record checks on empty collections rely on the isolated regression data. | PASS |
| Production inventory and live Atlas | Provisional inventory excluded in production-mode smoke. Atlas connection and production records unverified. | PARTIAL |

See [regression evidence](PHASE_4_TEST_REPORT.md) for populated booking, payment and enquiry cases. The audit reports anomalies for review and performs no repair.
