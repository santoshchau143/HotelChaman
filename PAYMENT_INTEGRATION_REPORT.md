# Payment integration report

Phase 5B used the configured Test Mode key pair in an isolated local instance with a temporary signing secret. Razorpay created a ₹599 INR order and completed a hosted NetBanking simulation. The app verified the signed callback and capture, confirmed the booking, served the paid PDF and reflected the payment in guest history and administrator revenue. Hosted dismissal and UPI payment remain unverified. The main webhook setting is deferred until deployment.

Two concurrent replays of a genuine success callback returned the same booking and a single revenue credit for that order. A separate simulated bank decline returned `failed` from Razorpay's order-payments API. Its local booking stayed pending and unpaid while provider webhook delivery was outside the test.

| Behavior | Status | Evidence |
| --- | --- | --- |
| Server order and ownership | PASS | Isolated tests used stored amount and INR, rejected another guest and a client-supplied amount, and rejected invalid verification signatures. |
| Interrupted order creation | PASS | After a simulated provider write and lost response, the app looked up the exact receipt and booking note. Concurrent retries recovered one provider order and did not create a second one. Recovery refused no-match results. |
| Hosted checkout interaction | PASS with mock | Chromium dismissed the first checkout, handled a decline without opening another overlay, refreshed, and confirmed one backend verification on the same order. |
| Capture, webhook and refunds | PASS | Isolated tests covered raw-body HMAC, invalid signature, repeated signed delivery, wrong amount or currency, failed and captured events, out-of-order deliveries and full or partial refund state. |
| Late capture | PARTIAL | The app sends expired captures to reconciliation without taking room inventory from a replacement booking. Automatic reacquisition after expiration is still pending. |
| Payment dashboard | PASS | Payments show the booking, guest, room category, method, amount, relevant provider references, collection date and refund state. Reconciliation uses the provider's own records. |
| Pay at Counter | PASS | Guest confirmation, unpaid document, admin collection, paid receipt and revenue regression are covered. |
| Actual Razorpay Test Mode checkout | NOT RUN | Test key ID and secret passed a read-only orders request. The checkout awaits the remaining private webhook setting. See [setup](RAZORPAY_SETUP_GUIDE.md). |
| Live payment and refund | NOT RUN | No live transactions or refunds authorized. |

The same stored order is reused during payment attempts. If an order creation outcome is unknown, retry first waits for the original request window and then recovers by receipt. An unverifiable or ambiguous outcome stays blocked for review. [Razorpay Orders API](https://razorpay.com/docs/api/orders/fetch-all/)
