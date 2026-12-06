# Phase 2 local readiness

Phase 3 updated the current evidence. The application runs locally and passed lint, 26 Node tests, 8 Chromium scenarios, the production build and isolated production smoke. The actual administrator was initialized and verified. [Administrator setup](ADMIN_SETUP_REPORT.md) · [Remaining tasks](REMAINING_TASKS.md)

Verification date is 6 December 2026. The workspace is `F:\HotelChaman`. The development application is at [http://localhost:3000](http://localhost:3000).

## Local operation

| Item | Status | Evidence |
| --- | --- | --- |
| Running development application | PASS | The hotel homepage responded on localhost:3000. |
| MongoDB schema and configuration | PASS | Read-only audit selected `grand_hotel_chaman` on port 27017, verified standalone topology, the 12 model collections and their declared indexes, and strict guest-phone validation. |
| Proposed rooms and legacy rooms | PASS | Initial provisioning created 20 rooms. A second run created zero and preserved all 20. The earlier demos had zero allocations, booking references and payments. Both are now inactive and retained. |
| Category booking | PASS | Preflight uses the selected dates and guest count. The category request and each physical-room attempt have stable idempotency keys. Room allocation remains a single atomic conditional update. |
| Booking and payment smoke coverage | PASS | Local booking lifecycle, counter collection and isolated gateway calls are exercised in automated tests. See the final test counts in the test report. |
| First local admin | PASS | The local account passed email and mobile login, dashboard access, logout and repeat-bootstrap checks. |
| Policy and contact completeness | PARTIAL | Address and telephone are confirmed. Check-in/out times, booking and cancellation terms, email and WhatsApp remain pending. |

Development is ready for provisional room availability, booking workflows and staff console access. Test accounts stayed in isolated databases.

## Production readiness

| Item | Status | Evidence |
| --- | --- | --- |
| Genuine inventory and business terms | PARTIAL | Proposed records are provisional and filtered out by production queries. Hotel-approved inventory and policies are pending. |
| Isolated local production smoke | PASS | The local production build is exercised on a separate port with seeded test-only data. |
| Live external providers | NOT RUN | Razorpay, Gmail and Twilio configuration is absent. Verification used isolated mocks. |
| Hosting, Atlas, deployment | NOT RUN | No deployment or hosted check has approval. |
| Git ownership | PARTIAL | Dubious ownership reproduced; per-repository repair command documented. |

See [test evidence](TEST_REPORT.md), [feature coverage](FEATURE_COVERAGE_REPORT.md) and the [hotel checklist](HOTEL_CONFIGURATION_CHECKLIST.md).

