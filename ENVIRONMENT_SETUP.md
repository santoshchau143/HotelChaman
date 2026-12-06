# Environment setup

`npm run setup:admin` reads optional `.env` and then `.env.local`. The latter overrides duplicate file entries and existing process variables take priority. The read-only audit reports conflicting admin variable names without their values.

Use `.env.local` for local secrets and copy the key names from `.env.example`. The repository ignores populated environment files. Keep JWT_SECRET and OTP_SECRET distinct and generate at least 32 random bytes per secret. The current environment file was created with independent 48-byte cryptographic values.

| Variables | Purpose |
| --- | --- |
| MONGODB_URI | Local value is `mongodb://localhost:27017/grand_hotel_chaman`. Production requires its own Atlas database and TLS. |
| APP_URL | Same origin used in the browser, including HTTPS and any port. Local defaults to `http://localhost:3000`. |
| JWT_SECRET, OTP_SECRET | Independent server-side secrets for session signing and password-reset grant HMAC. |
| ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD | Explicit first-admin bootstrap only. Remove the initialization password after use. |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Online order API, verification and webhook. Use Razorpay test mode for a later provider test. |
| TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID | Private Verify SMS values. The service SID begins with VA. Keep blank until approved provider activation. |
| OTP_SMS_PHONE_LIMIT, OTP_SMS_IP_LIMIT | Hourly application send limits. Defaults are four per mobile and 20 per IP, with maximums of ten and 100. |
| NEXT_PUBLIC_WHATSAPP_NUMBER | Optional published business contact fallback. A verified WhatsApp number can also be saved in Hotel Settings. |
| TEST_MONGODB_URI | Optional loopback, strictly named test namespace on port 27017. Suites create independent suffixed test databases. |

Online checkout requires its three Razorpay settings. Public pages, password sign-in and existing booking history work with the provider keys blank. All new bookings require verified phone ownership. Previously verified guests can use Pay at Counter. Actual SMS delivery is **DEFERRED — PAID PROVIDER REQUIRED**. [Twilio Verify setup](TWILIO_SETUP_GUIDE.md)

The public address and primary phone are transcribed from the provided hotel sign. Confirm real room numbers, capacities, amenities, rate changes, email, WhatsApp, directions, check-in and check-out times and all policies with the hotel before production. Availability cards label demo rooms when they are used locally.



## Atlas preparation

Use the ignored `.env.atlas.local` file for `ATLAS_MONGODB_URI`, `ATLAS_EXPECTED_HOST` and `ATLAS_EXPECTED_USERNAME` during approved cloud setup. Local development continues using `.env.local`. The Atlas check is explicitly selected and leaves the local environment unchanged. [Atlas setup guide](MONGODB_ATLAS_SETUP_GUIDE.md)
