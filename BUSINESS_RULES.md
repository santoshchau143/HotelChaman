# Business rules and evidence

Phase 4 confirmed date-specific physical availability, one owner per occupied night, retriable checkout identity and late-payment reconciliation without reallocation. Historical room categories use a booking snapshot where present. Current inventory is provisional and excluded in production mode. Business decisions are tracked in [remaining tasks](REMAINING_TASKS.md).

| Brief item | Enforcement and verification evidence |
| --- | --- |
| 1–2 · Overlap and concurrency | The room update reserves an entire half-open date range conditionally in one atomic write. The integration race asserts exactly one overlapping confirmation. |
| 3–5 · Dates and capacity | Strict calendar parsing, Asia/Kolkata today's date, positive date range and room capacity are checked on the server. Unit tests exercise invalid dates and the checkout boundary. Integration tests reject excess guests. |
| 6–7 · Prices and amounts | Checkout recomputes total from the stored nightly rate, stay length and configured tax rate. The administrator enters nightly prices in rupees. The room form converts decimal amounts to integer paise, and server-side range and integer checks reject invalid amounts. Integration rejects client totals. |
| 8–9 · Payment verification and counter status | Razorpay capture requires server lookup, correct order, amount, currency and inventory. Counter checkout confirms with UNPAID. Tests exercise both paths. |
| 10–11 · Repeated callbacks and webhooks | Conditional booking transition plus the unique provider payment ID make duplicate deliveries idempotent. Concurrent callback and webhook are exercised with a mock provider. |
| 12–14 · Expiry, late capture and cancellation | The hold deadline is checked inside the update. Release follows terminal booking state and uses booking ID. Late captures enter REQUIRES_REVIEW. Integration covers replacement allocation and cancellation. |
| 15–16 · Ownership and roles | Guest queries use authenticated guest ID. Admin uses a distinct cookie, token audience and role check. Integration and browser coverage include denied data and admin access. |
| 17–19 · Phone-only guests | Guest validator and unique normalized phone index reject invalid and duplicate numbers. Registration and password sign-in use the normalized phone number. An authenticated guest can confirm Pay at Counter without OTP. |
| 20–21 · OTP and grants | OTP is used only for forgotten-password recovery and fails closed without Twilio. Matching, unexpired challenges are consumed atomically. Reset grants require the original account session version. Tests cover expiry, concurrent verification and replay. |
| 22–23 · Admin bootstrap and login | Both canonical lookup forms map to the same Admin. The unique bootstrap key and existing-account check preserve the stored hash. Both identifiers and repeated initialization are tested. |
| 24–25 · Immutable snapshots and history | Booking stores the accepted price and original room title/number. Room management uses status changes and exposes no delete API. Tests change the price after booking and preserve the snapshot. |
| 26 · Collected revenue | Revenue uses recorded counter receipts and verified accepted Razorpay records with refunds deducted. Integration starts from unpaid and asserts the amount after counter receipt. |
| 27–28 · Transitions | Booking actions require allowed prior states. Counter settlement and provider status changes have independent guards. Integration tests invalid booking checkout and both failed and captured provider states. |
| 29 · Enquiry isolation | Enquiries have their own workflow, unique reference and notification. Integration asserts a retry creates one enquiry and zero bookings. |
| 30 · Database errors | Shared connection utility and route wrapper expose generic availability errors. A production process with intentionally invalid MongoDB configuration returned a sanitized HTTP 503. |
| 31–32 · Retry and interrupted writes | Unique request keys, owner-aware allocation retries and conditional payment projections; simulated interruption after the room write and replay are exercised. |
| 33 · Missing providers | Pay at Counter remains available. The release candidate enables online checkout only with a complete Razorpay Test Mode configuration. Forgotten-password recovery requires configured Twilio Verify. |
| 34–36 · Initialization and separation | Process startup connects without resetting records. Tests use guarded, newly named local databases. Setup installs the guest validator before creating dependent indexes and is repeatable. Failure-injection coverage for all setup steps remains separate. |
| 37 · Allocation cleanup | Releases target booking ID, except pruning ranges fully in the past. A concurrent hold cleanup test checks another booking's inventory survives. |
| 38–39 · Financial reconciliation | Cancelled paid bookings enter refund review. Verified provider refund updates settle online status. Counter settlement is conditional and uses one payment row. Integration asserts duplicate counter recording and provider-confirmed refund. |
| 40 · Private API checks | Every private route checks the session on the server. Browser tests exercise cross-account attempts, role separation and rejection of an invalid request origin. |

Operational limits are 30 nights per stay, check-in within one year, a 15-minute online payment hold and a two-minute interrupted draft window. These are configurable in code and are documented independently of hotel-specific policies. Online guest cancellation stays disabled until enabled in Hotel Settings with the confirmed terms.

## Phase 2 category inventory and settlement

- Public availability groups eligible rooms by AC and Non-AC and displays counts for the selected stay. Eligibility includes all requested nights, guest capacity, operational status and development inventory scope.
- A category request stores its initial ordered candidate snapshot under a unique guest and idempotency key. Each physical-room attempt reuses the existing atomic room update. Concurrent replays attempt the same sequence; fallback occurs only after a terminal allocation failure. An accepted online hold stays tied to its original room even after it expires.
- The category checkout amount is recomputed using the stored room rate and hotel tax settings. The submitted maximum is the customer's approved cap. It cannot lower a room's computed price. If the cap can no longer be met, the guest reviews updated availability.
- A duplicate counter collection returns HTTP 409 and preserves a single received payment. The unused demo rooms were deactivated after checking their references. Provisional room numbers and amenities remain local development data and are excluded from production inventory.

Phase 3 adds tests for the one-, two- and three-night server prices, a sold-out category, room uniqueness and administrative searches.

