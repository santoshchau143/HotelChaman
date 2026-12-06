# Test report

The [Phase 4 test report](PHASE_4_TEST_REPORT.md) records 29 passing Node tests, nine passing Chromium cases, the build, production smoke and private administrator verification. The [browser report](MANUAL_ACCEPTANCE_TEST_REPORT.md) links screenshots and generated PDF examples.

Verification date is 6 December 2026. The local application database was inspected read-only before and after approved inventory setup. Automated suites use fresh suffixed local test databases and generated test secrets. No payment, SMS or email was sent during verification.

## Phase 3 current results

- **PASS** ESLint, 26 Node tests and 8 Chromium scenarios. New cases cover exact nightly rates, sold-out categories, administrative filtering and uniqueness, guest password changes, all six enquiry types, and server-side logout revocation while an independent session stays active.
- **PASS** Next.js production build and isolated production smoke. The production admin login issued a Secure, HttpOnly, SameSite=Lax cookie and authenticated a request to the dashboard.
- **PASS** Read-only audit of the local standalone MongoDB database. Thirteen model collections, 31 declared indexes, the guest phone validator and orphan checks passed. The two historic demos remain inactive.
- **PASS** The production dependency advisory check reported zero known vulnerabilities.
- **PASS** Actual local bootstrap succeeded. Email and mobile login reached the same account and dashboard. Incorrect-password rejection, bcrypt verification, repeat initialization and logout revocation passed.
- **NOT RUN** Live Razorpay, Gmail, Twilio, Atlas and hosted Netlify. Chromium and service mocks verified only the listed local scenarios.

## Phase 2 results

| Verification | Status | Evidence |
| --- | --- | --- |
| ESLint and production build | PASS | Both commands exited 0. Next generated 38 route entries during the build and completed optimization. |
| Node suite | PASS | 22 of 22 tests passed. A separate child process exited after reserving inventory and the same request resumed on retry. Concurrent category requests acquired distinct rooms while a replay returned the same booking. An expired accepted category hold could not acquire a different room on replay. |
| Chromium suite | PASS | 7 of 7 scenarios passed. Public and private layouts, payment and confirmation, admin management, all protected admin methods, the mocked payment and recovery flows, and the no-JavaScript POST credential fallback passed. |
| Public inventory on localhost | PASS | Chromium verified 10 AC and 10 Non-AC rooms for a free date range at ₹599 and ₹499. Three guests returned zero results. The availability page was checked at 375, 768 and 1440 px. |
| Local production smoke | PASS | Separate process at 127.0.0.1:3202 and an isolated database. Homepage and six services returned 200, only the explicitly non-provisional fixture was public, the admin form used POST, and the admin API returned 401 with no-store. |
| Designated MongoDB audit | PASS | 12 collections, 30 declared indexes, unique and partial payment constraints, and strict guest phone validation. Zero missing audited references. The inventory change left 20 provisional records active and both prior demo records inactive. |
| Private administrator setup | NOT RUN | The exact saved `.env.local` validated the database and URL. The four bootstrap identity/password checks failed because the fields were absent. No admin was created. Credential verification used isolated fixtures. |
| Git ownership diagnosis | PASS | Git reports a sandbox owner mismatch. A scoped one-command override worked. The persistent setting was left unapplied. |
| Provider network checks and hosting | NOT RUN | Payment and delivery credentials are absent; provider workflows ran with mocks. Deployment is awaiting explicit approval. |

## Phase 1 baseline

| Verification | Status | Evidence |
| --- | --- | --- |
| Runtime versions | PASS | Node 24.14.1, npm 11.11.0, MongoDB 8.2.7, Next.js 16.5.0 and React 19.3.1. |
| Local MongoDB and setup | PASS | Database ping succeeded on port 27017. Setup selected grand_hotel_chaman and reported standalone mode. Eleven model collections and their declared indexes were listed. Guest validation reports strict/error for a required canonical phone string. |
| Dependency lockfile | PASS | Declared production and development dependencies match the lockfile root. |
| Lint | PASS | npm run lint exited 0 with the final application source. |
| Unit suite | PASS | Four tests passed for normalization/passwords, JWT, IST dates and overlapping stays, paise arithmetic, state guards and raw signature/HMAC validation. |
| Integration suite | PASS | Eight isolated MongoDB tests passed. Evidence includes one winner for concurrent overlap, 409 capacity/transition checks, 404 cross-guest booking access, one record after repeated counter settlement, restored inventory after a timed hold and preserved price snapshots. |
| OTP recovery | PASS | Isolated mocked delivery exercised expiry, concurrent single-use verification, reset grant rejection and session invalidation. |
| Razorpay service | PASS | Injected provider tests exercised failed and captured payments, callback signature rejection, concurrent duplicate raw webhooks, wrong amounts, late capture reconciliation, and provider-confirmed refunds. |
| Browser suite | PASS | All six scenarios passed in 1.6 minutes. Coverage includes public pages, seven responsive widths, guest registration and checkout, PDF access and authorization, admin modules, mock Razorpay Checkout and mock recovery. |
| Credential form fallback | PASS | Chromium with JavaScript disabled submitted a login via POST with an empty URL query and the fixture password in the request body. |
| Production dependency advisory check | PASS | npm audit --omit=dev reported zero known vulnerabilities. |
| Production build | PASS | Next.js compilation and page data collection succeeded. |
| Production local HTTP | PASS | Local production server returned homepage and services 200. Verified that it excluded demo rooms and returned 401 for an unauthenticated admin request. |
| Safe database configuration failure | PASS | A separate local production process with a deliberately invalid URI returned the generic 503 response. |
| Windows Git ownership repair | FAIL | Windows denied changing the owner of the empty repository created by the sandbox. A per-command safe.directory override successfully read the repository status. |
| Full WCAG audit, live provider calls and payments | NOT RUN | Focused keyboard, responsive, image and navigation tests were authored. No provider credentials were used. |
| Atlas and Netlify execution | NOT RUN | Configuration and setup steps are in the deployment guide. |
| Per-step failure injection of the database initializer | NOT RUN | Repeat initialization and new collection constraints are tested. |

Local production smoke processes were stopped after verification. Fixture credentials are only present in test source and are applied to isolated test databases. The designated local application database retains six service categories and has no guest, booking or payment fixture records.

