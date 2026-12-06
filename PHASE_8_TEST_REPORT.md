# Phase 8 test report

Release under test is `1a30a27d88dd2f4e3d079bfb92dbd1051542fc61` on `main`.

| Check | Status | Result |
| --- | --- | --- |
| Lint | PASS | ESLint exited cleanly. |
| Unit and integration | PASS | 41 tests passed on isolated local MongoDB. |
| Chromium | PASS | 10 scenarios passed in 3.2 minutes, including seven responsive widths, navigation, payment mocks, receipt generation and authorization. |
| Local verification build | PASS | Next.js 16.5.0 built under Node.js 24 and generated 40 static pages alongside server routes. |
| Local production smoke | PASS | Isolated production server verified secure cookies, public pages, admin protection, provider-disabled behavior, verified counter booking and a protected PDF. |
| Existing local app and records | PASS | Local home and admin login were reachable. Business and administrator fingerprints matched the recorded baseline. |
| Atlas workstation preflight | PASS | Authenticated TLS, scoped permissions, 13 collections, 34 indexes and the strict validator passed again after password rotation. |
| Netlify build and runtime | NOT RUN | First deployment requires explicit approval and completion of the network and credential checks. |
| Netlify performance | NOT RUN | Hosted loading, pool reuse, cold starts and PDF timings remain to be measured. |

All verification writes were confined to isolated local test databases. The Atlas checks were read-only.
