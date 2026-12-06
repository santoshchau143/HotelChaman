# Feature coverage report

Phase 4 evidence, status and remaining gaps by feature are in the [local acceptance matrix](FINAL_LOCAL_ACCEPTANCE_REPORT.md). Checkout retry recovery and admin room-category filtering now have Chromium coverage.

Phase 3 verified server-side session revocation, room uniqueness, sold-out categories, the six standard nightly-rate calculations and production cookie attributes. See the [current verification matrix](FINAL_IMPLEMENTATION_REPORT.md).

## Phase 3 limits

| Requested detail | Status | Evidence or gap |
| --- | --- | --- |
| Live admin email and mobile ownership verification | NOT RUN | Recovery service and delivery mocks were exercised. Provider credentials are absent. |
| Guest change-password form and full guest-account validation matrix | PARTIAL | The change-password service verified current-password validation and session invalidation. A browser pass of that form and each individual validation message remains pending. |
| Checkout refresh and transient network retry | PARTIAL | Server idempotency and interrupted process recovery were verified. Dedicated browser refresh and simulated network failure during checkout are pending. |
| Payment cancellation and provider method list | PARTIAL | Capture, rejection, callback verification, reconciliation and refund were covered with mocks. Live UPI and NetBanking and a focused browser dismissal test are pending. |
| Receipt print and file rendering | PARTIAL | Receipt state, protected PDF download and mobile layout were checked. A full visual print audit remains pending. |
| Every admin statistic and every workflow combination | PARTIAL | Management sections and targeted data-backed statistics were verified in isolation. Each card and mutation combination did not have an independent assertion. |

This matrix compares the working app with the original master brief and Phase 2 requirements. PASS means an executed check verified the stated scope. PARTIAL identifies features waiting on data or broader verification.

| Area | Status | Evidence or remaining scope |
| --- | --- | --- |
| Local stack, file structure, dynamic Next.js and MongoDB | PASS | App runs on localhost using the designated standalone database on port 27017. Read-only audit validates declared indexes and strict phone validation. |
| Premium hotel theme, logo, navigation and three device classes | PASS | Chromium checks exercise public pages and staff workflows at mobile, tablet and desktop widths. Homepage also spans seven widths. |
| Public home, rooms, all six services, gallery and contact | PASS | Browser routes, navigation, image load checks and form flows. Address and phone confirmed. |
| Hotel imagery and broader accessibility | PARTIAL | Real photos retained, illustrative or placeholder images remain where individual room or service photos are unverified. Keyboard and responsive checks ran. Full WCAG audit remains pending. |
| Initial prices and proposed room inventory | PASS | Two sets of ten active provisional rooms, capacity 2, at ₹599 AC and ₹499 Non-AC. Repeated initialization preserved all 20 records. Two original demo records remain inactive. |
| Category availability and automatic assignment | PASS | Counts reflect selected stay and capacity. Atomic nightly-range reservation assigns a room from the category, preserves retry identity, and respects the checkout total cap. |
| Booking dates and concurrency | PASS | Invalid calendar ranges, overlap, adjacent dates, different rooms, same-key duplicates, cancellation, maintenance, inactivity and checkout are checked using isolated MongoDB. A child process exits after room allocation and the original request recovers. |
| Pay at Counter and receipts | PASS | Payment due precedes settlement, concurrent duplicate recording returns 409, one payment remains, and paid/refunded revenue is calculated from database records. |
| Razorpay payment checks, webhooks and refunds | PASS | Mock provider fixtures cover order creation, amount, currency, ownership, capture, invalid signature, duplicates, out-of-order messages, late captures and refunds. |
| Live Razorpay payment operation | NOT RUN | Provider keys absent. No real transaction performed. |
| Guest account, role checks, login limits and ownership | PASS | Isolated Node and HTTP tests for canonical phone uniqueness, hashing, account status, role separation, session expiration, cross-guest receipts and CSRF. |
| Recovery and phone verification | PASS | Isolated OTP and browser mocks verify expiry, attempt limit, cooldown, reuse, grants and invalidation. |
| Live Gmail and Twilio | NOT RUN | Provider settings absent. No real delivery attempted. |
| Admin staging workflows and authorization | PASS | Browser and isolated services verify dashboard, rooms, settings, booking actions, receipt, revenue, enquiries, notifications and guest deactivation. Every protected admin method was checked with anonymous and guest sessions. |
| First real administrator | PASS | The actual local account passed bootstrap, email and mobile login, incorrect-password rejection, repeat initialization and logout revocation. |
| Real policies, business contacts and inventory sign-off | PARTIAL | Address and phone confirmed. Hotel email, WhatsApp, times, policies and final real inventory remain pending. |
| Database data relationships | PASS | The live database has the required indexes and validator; reference audit is clean. Populated reference and payment behavior are exercised in isolated fixtures. |
| Receipt international text | PARTIAL | The browser printable version preserves Unicode; PDF download uses Western fonts. |
| Performance and independent security review | PARTIAL | Optimized images, scoped query indexes and runtime request checks are implemented. No formal load or third-party penetration test was run. |
| Git ownership diagnostic | PASS | Current Windows identity, actual owner, dubious-ownership error and scoped override verified. |
| Persistent Git trust, commit, push and deployment | NOT RUN | Specific trust command documented. Deployment and Git history changes await explicit approval. |
| Live Atlas and Netlify | NOT RUN | Local production build and runtime smoke are distinct from the untested hosted environment. |

