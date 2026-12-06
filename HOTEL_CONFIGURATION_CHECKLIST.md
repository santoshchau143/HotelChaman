# Hotel configuration checklist

The bootstrap reads optional .env and then .env.local. The private local file supplied all four valid fields and bootstrap succeeded. [Administrator setup report](ADMIN_SETUP_REPORT.md)

## Local business configuration

| Item | Status | Current value or required input |
| --- | --- | --- |
| Public address | PASS | Beside L.N. TVS, near Toll Plaza (NH 27), Madawa Nagar, Basti. Confirmed and persisted. |
| Public telephone | PASS | +91 78006 22260. Confirmed and present in Hotel Settings. |
| WhatsApp and public email | PARTIAL | Fields are available. The hotel has yet to supply the public values. |
| Check-in, check-out, booking and cancellation policies | PARTIAL | Fields are available. Hotel-approved times and terms are pending. Guest cancellation stays disabled until policy is configured. |
| Refund policy and taxes | PARTIAL | Confirm the approved refund terms, cancellation charges and applicable taxes. Local defaults stay in use pending that decision. |
| Room photography | PARTIAL | Confirm which photos represent the AC and Non-AC categories and supply missing service and room photos. |
| AC rooms | PASS | Provisional 101–110, ₹599 per night, capacity 2 adults. Air conditioning, double bed, attached bathroom, free Wi-Fi, television, ceiling fan, room service and drinking water. |
| Non-AC rooms | PASS | Provisional 201–210, ₹499 per night, capacity 2 adults. Double bed, ceiling fan, attached bathroom, free Wi-Fi, television, room service and drinking water. |
| Confirmed physical inventory | NOT RUN | The proposed numbers and amenities are local development data until confirmed by the hotel. |
| Legacy demos | PASS | The two prior demos remain in MongoDB with inactive status. The pre-change audit found zero allocations, bookings and payments. |
| First local administrator | PASS | Both local sign-in methods and dashboard access were verified. |

The public results display date-specific availability counts for AC and Non-AC inventory. Staff can manage each room, including price in paise, amenities, capacity, activation and maintenance. The source hotel photographs are preserved. The Non-AC listing uses an existing room image for the provisional inventory. Confirm category-specific photos before production.

## Create the first admin privately

1. Save `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE` and `ADMIN_PASSWORD` in the ignored `.env.local`. Leave the corresponding fields blank in the shareable `.env.example`.
2. Choose a new unique password with at least 12 characters, an uppercase letter, a lowercase letter and a digit. Keep it within bcrypt's 72-byte limit. Replace any other account password that reused the exposed template password.
3. When the entries are saved, confirm readiness in chat without including the values. The bootstrap uses `npm run setup:admin`. Repeating it preserves a previously created admin and its password.
4. Sign in through `/admin/login`. Verify email and mobile sign-in, the same account identity, wrong-password rejection and logout. Retain the working password privately and clear the one-time `ADMIN_PASSWORD` entry after setup and verification.

## External provider configuration

The local audit checks key presence only. Use provider-generated credentials in `.env.local` and reload the development environment after saving. See the [Razorpay setup guide](RAZORPAY_SETUP_GUIDE.md) and [external integration checklist](EXTERNAL_INTEGRATION_CHECKLIST.md) for verified provider references.

| Provider | Local configuration | Live result |
| --- | --- | --- |
| MongoDB | Exact local connection and database verified. | Local PASS; Atlas NOT RUN. |
| Application URL | Configured for `http://localhost:3000`. | Local PASS. |
| JWT and OTP secrets | Present, distinct and at least 32 bytes each. | Local PASS. |
| Razorpay | All three provider keys absent. | Injected mocks PASS; provider NOT RUN. |
| Gmail SMTP | Neither credential configured. | Provider NOT RUN. |
| Twilio SMS | All three provider keys absent. | Injected mocks PASS; provider NOT RUN. |

1. **Razorpay**. Use your Razorpay account's Test Mode, generate a key pair and add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Generate a distinct webhook secret and put it in `RAZORPAY_WEBHOOK_SECRET`. When an approved HTTPS test endpoint is available, configure its `/api/payments/webhook` path for `payment.captured`, `payment.failed` and `refund.processed`. Keep the local and test checkout on test keys. [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/) · [Razorpay webhooks](https://razorpay.com/docs/webhooks/)
2. **Gmail SMTP**. Enable 2-Step Verification on the intended sender account and use its app-password settings if enabled by account policy. Save the mailbox address in `GMAIL_SMTP_USER` and the generated app password in `GMAIL_SMTP_APP_PASSWORD`. The app uses TLS on smtp.gmail.com port 465. [Google app passwords](https://support.google.com/accounts/answer/185833)
3. **Twilio**. Use the intended account or subaccount's Account SID and Auth Token. Create or select a Messaging Service with an approved sender for the destination and add its Messaging Service SID. Save them in `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_MESSAGING_SERVICE_SID`. Review current India sender and delivery requirements with Twilio before enabling SMS. [Twilio Messaging Services](https://www.twilio.com/docs/messaging/services)

## Git on Windows

The Git directory is owned by `DESKTOP-FPO6EIC\CodexSandboxOffline`. The active Windows account is `DESKTOP-FPO6EIC\Santosh Chaudhary`. Git reported dubious ownership. A one-command `-c safe.directory=F:/HotelChaman` override verified read-only status.

To trust this specific repository persistently after confirming the path, use this command from your Windows account.

```powershell
git config --global --add safe.directory F:/HotelChaman
```

The persistent setting, ownership change, commits, pushes and deployment require separate authorization.

