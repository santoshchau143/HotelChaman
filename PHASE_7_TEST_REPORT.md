# Phase 7 test report

| Check | Result | Evidence |
| --- | --- | --- |
| Unit and integration | PASS | 41 tests passed. They cover booking overlap, allocation interruption and recovery, expired holds, cancellation, payment idempotency, authentication, OTP and PDF generation. |
| Local connection behavior | PASS | Timed out with a sanitized application message at about five seconds, reconnected successfully to a loopback test database, and shared the same connection for concurrent and subsequent calls. |
| Lint | PASS | ESLint completed cleanly. |
| Build | PASS | Owner clarified approval for the local verification build. Next.js generated all 40 static pages. |
| Production smoke | PASS | Separate production process and isolated MongoDB. Public pages, admin access control, secure cookies, missing-SMS behavior, verified counter booking and protected PDF all passed. |
| Chromium first full run | FAIL | Nine of ten passed. The administrator workflow hit a maintenance badge assertion while the room edit form was still open. |
| Chromium revised full run | PASS | All 10 scenarios passed in 3.5 minutes. The admin workflow verifies the successful room PATCH and visible status badge, then waits for the paid receipt heading. One connection-reset retry applies only to the identity GET. |
| Local database preservation | PASS | Read-only fingerprints matched for local business collections and the administrator. The existing homepage and admin sign-in both returned HTTP 200. Expiring OTP, rate-limit and revoked-session metadata were excluded from the fingerprint. |
| Actual Atlas tests | PASS | Scoped DNS, TLS and authentication passed. Initialization and repeat initialization passed with 13 collections, 34 indexes and the strict validator. The approved cloud administrator passed both login identifiers, invalid-password rejection and session revocation through the auth service. |
| Live SMS | DEFERRED — PAID PROVIDER REQUIRED | Local suites use isolated provider fixtures. |
