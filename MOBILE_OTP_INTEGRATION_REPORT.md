# Mobile OTP integration

- Guest registration requires policy and SMS consent. It creates an unverified account and attempts an SMS when Verify is configured. The profile recovers an eligible pending challenge from MongoDB after refresh and continues to the original checkout after verification.
- Bookings require a verified guest in every environment. Password sign-in, saved bookings and public hotel browsing continue without Twilio.
- The administrator retains email and mobile password sign-in. Admin Settings enrolls the existing registered phone. Admin recovery requires an already verified mobile number.
- A guest can request a phone change using the current password. The existing number stays active until the replacement is verified. A successful change increments the session version and issues a replacement session.
- Twilio Verify v2 owns code generation and approval. The application holds only metadata and a digest for reset authorization. The former email and Programmable Messaging transports were removed.

**Actual SMS delivery is DEFERRED — PAID PROVIDER REQUIRED.** The application fails closed until configured. [Future setup](TWILIO_SETUP_GUIDE.md)
