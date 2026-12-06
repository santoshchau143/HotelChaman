# Phase 5 verification

Phase 5B reran the Node and Chromium suites with 33 and nine passing scenarios respectively. ESLint, the production build, local production smoke and the read-only main database integrity audit passed. Phase 5B staged 171 reviewed paths and confirmed hosted Razorpay Test Mode NetBanking success, provider-confirmed decline, a paid receipt and duplicate callback safety. Private administrator rotation remains pending.

The development app remains at [localhost:3000](http://localhost:3000) with [administrator login](http://localhost:3000/admin/login). This matrix separates isolated local verification from GitHub upload and production.

| Feature | Expected | Actual | Method and evidence | Status | Remaining |
| --- | --- | --- | --- | --- | --- |
| Secret audit | Candidate content and history exclude secrets | Blank template, ignored private configuration, no pattern or configured-value matches in upload candidates | Local and Git file scan | PASS | Actual rotation remains a separate gate. |
| Administrator rotation | Preserve identity and invalidate prior sessions | Fixture passed. Actual change pending private confirmation. | Isolated Node and local account preflight | AWAITING APPROVAL | Actual old/new password and rotation-session checks. |
| Administrator email login | Correct identity and dashboard access | Actual account by email reached dashboard and signed out | Private local HTTP | PASS | Repeat after rotation. |
| Administrator mobile login | Same account and dashboard access | Actual mobile resolved to the email account and signed out | Private local HTTP | PASS | Repeat after rotation. |
| Session invalidation | Revoked sessions return HTTP 401 | Logout passed on both real sessions. Rotation invalidated fixture sessions. | HTTP and isolated Node | PARTIAL | Actual rotation revocation. |
| Git trust and status | Intended root supports ordinary Git commands | Exact approved trust entry fixed ordinary status | Git on Windows | PASS | None. |
| GitHub origin and main | Only approved remote, branch main, no unexpected history | Correct fetch/push configuration and no advertised refs | Git remote and branch queries | PASS | Recheck before upload. |
| Ignore rules and Git history | Private files ignored, template eligible, clean history | Ignore checks passed. No staged or reachable local commits. | Git ignore/index/ref checks | PASS | Candidate stage and approval pending. |
| Admin workflows | Dashboard and management reflect database records | New filter, rotation and metric cases passed. Browser covered representative workflows. | [Administrator report](ADMIN_WORKFLOW_TEST_REPORT.md) | PARTIAL | Individual pagination and all image edits. |
| Unicode PDF | Correct Hindi, accents, long names and layout | Two synthetic A4 documents rendered with fonts embedded and rupee totals | [PDF report](PDF_UNICODE_TEST_REPORT.md) | PASS | Physical printing and deployed rendering. |
| Mocked Razorpay | Safe creation, settlement and recoverable checkout | Tests covered lost order response, dismissal, failure, refresh, signature verification and reuse | [Payment report](PAYMENT_INTEGRATION_REPORT.md) | PASS | Live account delivery and test transaction. |
| Razorpay Test Mode credentials | Authenticate to the provider using Test Mode configuration | The Test Mode key pair passed a read-only provider request. | Razorpay orders endpoint returned HTTP 200 | PASS | Private webhook secret still pending. |
| Razorpay Test Mode checkout | Complete an actual hosted sandbox payment | Checkout awaits full configuration. | [Setup guide](RAZORPAY_SETUP_GUIDE.md) | NOT RUN | Private webhook secret and isolated provider checkout. |
| Live Razorpay | Process real settlement with approval | No live verification | Local mocks only | NOT RUN | Separate live approval. |
| Pay at Counter | Correct inventory, payment and receipt | Unpaid and paid flows and revenue covered | Node and Chromium | PASS | None in covered flow. |
| Booking concurrency | No duplicate inventory or booking | Last-room contenders, cancellation, checkout retries and late capture races passed | Isolated MongoDB fixtures | PASS | Automatic reacquisition after expired hold remains outside the current flow. |
| Database integrity | Expected target, indexes and references | 13 collections, expected indexes, zero sampled integrity anomalies | [Database report](DATABASE_INTEGRITY_REPORT.md) | PASS | Main booking/payment datasets empty. |
| Security regression | Gate routes, preserve secrets and verify provider state | Role separation, ownership, sessions, malformed inputs and payment checks passed | Node, Chromium, dependency scan | PARTIAL | Independent security and load tests remain open. |
| Node suite | Green regression suite | 33 passed | `npm test` | PASS | None. |
| Chromium suite | Green browser regression | 9 passed | `npm run test:e2e` | PASS | Other browsers and devices. |
| ESLint | No lint errors | Passed | `npm run lint` | PASS | None. |
| Production build | Compile and trace runtime assets | Build generated 38 static pages and traced both fonts | `npm run build` and route trace | PASS | Netlify smoke. |
| Local production smoke | App and private endpoints work in production mode | Public routes, secure admin cookies, guest registration, counter booking and authorized PDF download passed. The booking smoke uses a guest verified with a mock OTP delivery transport. | `scripts/smoke-local.js` | PASS | Deployed smoke. |
| Upload candidate list | Reviewed list excludes local evidence and credentials | Proposed manifest generated locally. Index remains empty. | Git worktree and ignore checks | PARTIAL | Credential rotation and final approval. |
| Git commit | Create initial commit after approval | Index is empty and commit was withheld | Git status and refs | AWAITING APPROVAL | Password rotation and separate commit authorization. |
| Git push | Upload main only after approval | Remote queried read-only | Git remote refs | AWAITING APPROVAL | Rotation, security approval and commit. |
| Gmail SMTP and Twilio | Deliver approved verification messages | Mock delivery only | [Integrations](EXTERNAL_INTEGRATION_CHECKLIST.md) | NOT RUN | Credentials and permission to send. |
| MongoDB Atlas | Verify fresh approved production database | Local database only | [Integrations](EXTERNAL_INTEGRATION_CHECKLIST.md) | NOT RUN | Atlas configuration and tests. |
| Netlify | Deploy approved app and run production checks | Local optimized build only | [Integrations](EXTERNAL_INTEGRATION_CHECKLIST.md) | NOT RUN | Explicit deployment approval. |

A Phase 5 localhost baseline measured six warm requests per route. Median and maximum timings were 524 and 891 ms for the homepage, 32 and 32 ms for rooms, and 191 and 215 ms for date availability. Response sizes were 69,627, 7,610 and 9,170 bytes respectively. The two APIs remained private and uncached. Production profiling and external load testing remain open.
