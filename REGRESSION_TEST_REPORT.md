# Phase 11 regression test report

The verification build uses the existing JavaScript project. The Node, Chromium and production smoke suites use isolated local MongoDB fixtures. The development server remained on port 3000.

| Check | Result | Scope |
| --- | --- | --- |
| `npm run lint` | PASS | ESLint across the repository |
| `npm test` | PASS | 42 passed, 0 failed, 0 skipped |
| `npm run test:e2e` | PASS | 10 Chromium scenarios, 0 failed, 0 skipped, no retries observed |
| `npm run build` | PASS | Next.js production verification build |
| `node --env-file-if-exists=.env.local scripts/smoke-local.js` | PASS | Production-mode server, secure cookies, guarded routes, guest registration and sign-in, unavailable recovery, counter booking and collection, protected PDF |
| Public HTTPS checks | PASS | Route availability, public assets, anonymous API authorization and Atlas-backed reads |
| Physical device, external provider and destructive failure testing | NOT RUN | Isolated browser and provider fixture results cover the exercised paths |

Node integration coverage includes unique phones and room numbers, session rotation and revocation, booking concurrency and overlap, stale holds, paise amounts, idempotency, counter payment, six service enquiry types, and isolated provider fixtures. Chromium coverage includes registration without OTP, password sign-in and sign-out, booked-room recovery after a lost response, admin email and mobile login, admin room edits and counter collection, protected admin APIs and PDF downloads. It also checks mocked recovery and Razorpay only in the isolated test environment.

The server exposes 40 API route modules. Automated and smoke checks cover the principal workflows and the protected administrator route matrix. Per-route method and failure-mode coverage is **PARTIAL**. Full network or database outage injection across every route was **NOT RUN**. Live admin credentials were unnecessary for the read-only Phase 11 check. Actual SMS delivery is **DEFERRED — PAID PROVIDER REQUIRED**.
