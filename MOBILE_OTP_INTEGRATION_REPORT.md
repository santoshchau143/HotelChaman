# Mobile OTP integration

Phase 10 uses Twilio Verify only for forgotten-password recovery.

- Guest registration uses a normalized Indian mobile number and password. It creates a session without requesting an SMS or verifying the number. Guests can sign in and confirm Pay at Counter bookings without OTP.
- Guest recovery requires an approved code sent to the registered number. Administrator recovery also requires a previously verified recovery mobile. Admin email/mobile sign-in and signed-in password changes remain available.
- The standalone phone enrollment and guest mobile-change endpoints are retired. Existing verification timestamps and historical data are preserved. Successful guest recovery can record actual proof of control of the registered number.
- Twilio Verify v2 generates and approves codes. The app stores challenge metadata and a hashed reset grant. Missing provider configuration disables every step of the reset flow.

**Actual SMS delivery remains DEFERRED — PAID PROVIDER REQUIRED.** [Future setup](TWILIO_SETUP_GUIDE.md)
