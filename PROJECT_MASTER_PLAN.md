# The Grand Hotel Chaman implementation plan

The [Phase 4 plan](PHASE_4_PLAN.md) and [local acceptance report](FINAL_LOCAL_ACCEPTANCE_REPORT.md) record the completed verification and pending coverage. Provider activation and deployment remain subject to separate approval.

## Phase 1 · Inspection and architecture

- Workspace confirmed at F:\HotelChaman. Six JPEG originals are in images/. No existing application or Git repository was found.
- Node.js 24.14.1, npm 11.11.0 and Git 2.51.0 are available. MongoDB on port 27017 responded successfully. The target database had zero collections. The server reports standalone topology.
- Use Next.js 16 App Router, server-rendered marketing pages, interactive React forms and Node.js REST route handlers. Keep Mail, SMS and payment operations in server-only services. Keep private data in MongoDB and verify ownership at every private API.
- Store booking snapshots and use one atomic room update for a complete half-open stay allocation. Resolve interrupted writes and timed holds using conditional booking transitions and owner-specific allocation cleanup.
- Local configuration uses the designated MongoDB database. Test fixtures use an independently guarded loopback test database. Netlify configuration targets a separately supplied Atlas database.

## Execution

| Phase | Deliverable | Status |
| --- | --- | --- |
| 1 | Workspace inspection and architecture | Complete |
| 2 | Next.js initialization and copied images | PASS · app and lockfile created and six source photographs inspected |
| 3 | Database connection, schemas and initialization | PASS · local MongoDB ping, schema setup, indexes and phone validator checked |
| 4 | Responsive marketing pages | PASS · public routes rendered and tested at seven widths |
| 5 | Guest and admin authentication | PASS · isolated account creation, JWT isolation and email/mobile sign-in |
| 6 | OTP and password recovery | PASS · injected delivery, expiry, single-use and reset grant tests |
| 7 | Atomic availability and booking | PASS · concurrent booking and interrupted allocation recovery tests |
| 8 | Checkout and payment processing | PASS · counter settlement and mocked Razorpay reconciliation tests |
| 9 | Guest portal and documents | PASS · authenticated booking detail and PDF responses verified |
| 10 | Admin management | PASS · management APIs and dashboard exercised in isolated tests |
| 11 | Security and business rules | PASS · targeted authorization checks, negative tests and production dependency audit |
| 12 | Automated verification | PASS · 12 Node tests and six Playwright cases; see the Test Report for evidence and exclusions |
| 13 | Production build and performance | PASS · Next.js production build, request-level database reuse and optimized photographs |
| 14 | Netlify preparation and documentation | PASS · configuration and deployment guide prepared. Hosted runtime NOT RUN |

Physical inventory, contact details, and business policies require confirmation. No deployment, Git commit, push, or live provider calls are authorized.

## Phase 2 · Local configuration and deeper verification

- Confirmed the public address and phone. Seeded 20 provisional rooms and deactivated the two unreferenced demo rooms. Repeated provisioning preserved all existing records.
- Added date-specific category counts and automatic assignment using the existing atomic allocation. Protected the reviewed payment total and fixed duplicate counter settlement responses.
- Expanded Node and Chromium coverage for process interruption, dates, capacity, payment ordering, OTP caps, admin permissions, and responsive public and private pages.
- Recorded the Windows owner, exact repository trust command, and provider configuration status. The first real administrator, hotel policies, and hosted or live provider verification remain pending.

See [current readiness](LOCAL_READINESS_REPORT.md) and [feature coverage](FEATURE_COVERAGE_REPORT.md).

## Phase 3 · Administration and final local verification

Verify the private bootstrap against the designated database. Recheck logout revocation, admin authorization, inventory, room pricing and production behavior using isolated fixtures. Record results in the [test report](TEST_REPORT.md).

