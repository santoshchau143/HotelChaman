# Phase 4 test report

| Check | Result | Evidence |
| --- | --- | --- |
| ESLint | PASS | `npm run lint` exited successfully. |
| Node unit and isolated MongoDB integration | PASS | `npm test` passed 29 of 29. |
| Chromium | PASS | Final rerun passed all nine cases, including exact booking-path recovery. |
| Optimized build | PASS | `npm run build` compiled and generated 38 static pages. |
| Local production smoke | PASS | `scripts/smoke-local.js` checked the homepage, six services, provisional exclusions, admin route protection and secure cookie attributes. |
| Configured admin smoke | PASS | Real local HTTP email and mobile login, same database account, invalid password rejection, four-hour sessions, dashboard API and logout revocation. |
| Database inspection | PASS | `node scripts/audit-local.js` returned the expected target, indexes and zero anomalies in the measured data. |
| Runtime dependency advisories | PASS | `npm audit --omit=dev --audit-level=high` returned zero vulnerabilities. |
| Environment template | PASS | Four populated admin entries were cleared from `.env.example`. Private account configuration was preserved and local Git did not track the file. |
| Live providers and deployed application | NOT RUN | Local provider mocks and local production process only. |

The first Chromium run reported a false negative in the lost-response scenario. The browser had reached the recovered booking URL. The assertion now matches the exact pathname and the test also checks replayed request fields and one persisted booking.

Node cases include one winner among 12 contenders for the last room, simultaneous distinct bookings, partial allocation recovery, interruption in a separate process, category retry after expiry, price checks for one, two, three and five nights, late payment racing replacement allocation, and concurrent cancellation and replacement with a cancellation retry. Other coverage includes guest and admin sessions, guest OTP with mock delivery, signed payment fixtures, counter collection and all six enquiry services.

See [browser acceptance](MANUAL_ACCEPTANCE_TEST_REPORT.md), [database inspection](DATABASE_INTEGRITY_REPORT.md) and [final acceptance](FINAL_LOCAL_ACCEPTANCE_REPORT.md).
