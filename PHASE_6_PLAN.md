# Phase 6 plan

1. Replace the existing local OTP generation, Gmail transport and Programmable Messaging transport with Twilio Verify SMS. Keep password-based authentication and existing account records.
2. Bind every application challenge to its purpose, role, account, phone and current session version. Serialize provider use for each phone with an indexed lock and enforce resend and attempt limits in MongoDB.
3. Require mobile verification for booking in every environment. Add guest registration consent, refresh-safe verification, authenticated admin enrollment and verified guest phone changes.
4. Use isolated Node and Chromium mocks for enrollment, recovery, account separation, booking and regression tests. Run the existing production smoke check and audit the main database without changing account verification states.
5. Publish setup and test reports. Live SMS needs private Verify configuration and separate approval. Review the Git diff without committing or pushing.

Actual SMS delivery is **DEFERRED — PAID PROVIDER REQUIRED**. The current phase stops at local mocks and keeps the existing Verify configuration incomplete.
