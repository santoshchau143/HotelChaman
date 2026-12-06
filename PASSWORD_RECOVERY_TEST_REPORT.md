# Password recovery testing

The isolated suite covers guest and administrator SMS recovery, expiry, resend cooldown, five-attempt limits, single-use reset grants, role separation and session revocation. The administrator test first verifies the fixture's registered mobile number, then checks recovery and both password sign-in identifiers. The actual administrator's password and verification record are preserved.

Chromium exercises the guest reset form and SMS recovery enrollment in Admin Settings. The test runner intercepts the Twilio SDK transport with isolated fixtures. Actual SMS receipt, provider approval and live recovery are **DEFERRED — PAID PROVIDER REQUIRED**. [Phase 6 results](PHASE_6_TEST_REPORT.md)
