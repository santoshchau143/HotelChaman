# Phase 8 deployment report

The first Netlify Free deployment is live as a portfolio demonstration. The owner approved a permanent Atlas IPv4 access entry and reported it active without an expiry. The earlier six-hour plan was superseded. Deployment depends on Netlify's Free plan limits.

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| Netlify configuration | PASS, owner-confirmed | `grandhotelchaman`, Free, approved GitHub repository on `main`, `npm run build`, `.next`, Node.js 24 and Production variables. |
| Public app and HTTPS | PASS | [Website](https://grandhotelchaman.netlify.app) and [administrator portal](https://grandhotelchaman.netlify.app/admin/login) returned HTTP 200. The homepage sent HSTS and security headers. |
| Atlas connectivity from Netlify | PASS | Dynamic room, service and settings endpoints returned HTTP 200. |
| Atlas database and permissions | PASS | Workstation TLS authenticated with the rotated password and the sole scoped `readWrite` role. All 13 collections, 34 indexes and the strict guest validator passed. |
| Guest-record observation | PARTIAL | The post-deployment count was one guest, up from zero pre-deployment. The smoke tests created no guest and did not inspect or alter its details. Room, booking and payment counts remained zero. |
| Atlas permanent network exposure | PASS, owner-confirmed | Approved `0.0.0.0/0` active. This permits connection attempts from any IPv4 address. TLS and the scoped identity remain in use. |
| Public room and service lists | PASS | Both APIs returned empty lists. No provisional rooms were created. |
| Authenticated administrator | PASS | Live email and mobile logins resolved to the same administrator. The dashboard, production cookie flags, origin rejection and logout revocation passed. |
| Anonymous access controls | PASS | Admin and guest identity routes and the admin dashboard API returned HTTP 401 without credentials. |
| Local regression | PASS | 41 Node tests, 10 Chromium scenarios, lint, the verification build and isolated production smoke passed. |
| Security audit | PARTIAL | Public pages and sampled client assets had no credential-pattern matches. Exact private-value comparison and private Netlify log inspection remain outside the completed checks. |
| Live payments | DEFERRED | The settings endpoint reports online payments disabled. |
| Actual SMS | DEFERRED — PAID PROVIDER REQUIRED | OTP bypass and production OTP fixtures remain prohibited. |

[Netlify deployment report](NETLIFY_DEPLOYMENT_REPORT.md) · [Production smoke test](PRODUCTION_SMOKE_TEST_REPORT.md) · [Phase 9 verification](PHASE_9_FINAL_REPORT.md)
