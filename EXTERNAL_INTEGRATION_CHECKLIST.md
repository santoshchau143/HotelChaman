# External integration checklist

Live verification for all providers is **NOT RUN**. The Razorpay Test Mode key pair passed a read-only credential probe. The webhook setting and hosted checkout remain pending. Gmail SMTP and Twilio credentials were not present at inspection.

Phase 5 verified the specific GitHub origin, local `main` and a remote refs query that returned no branches. GitHub upload remains subject to the credential and approval checks. The optimized Next.js build traced both PDF fonts into the receipt handler. Production deployment remains pending.

## Razorpay

Use the [Phase 5 Test Mode procedure](RAZORPAY_SETUP_GUIDE.md) for the isolated provider checkout.

- Generate Test Mode API keys and set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Store a separate `RAZORPAY_WEBHOOK_SECRET`. [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/)
- Use an approved HTTPS callback endpoint for `/api/payments/webhook`. Subscribe to `payment.captured`, `payment.failed` and `refund.processed`. Keep the server-side HMAC over the raw request and verify Checkout signature and order, amount, ownership and capture against the provider. [Razorpay webhook verification](https://razorpay.com/docs/webhooks/validate-test/)
- With separate Test Mode approval, exercise success, dismissal, failure, redelivery, late capture, reconciliation and refund. Verify dashboard state and logs, collected revenue, inventory and paid receipt before requesting Live Mode approval.

## Gmail SMTP

- Enable Google two-step verification and create an App Password if the account policy allows it. Set `GMAIL_SMTP_USER` and `GMAIL_SMTP_APP_PASSWORD` privately. The existing transport uses Gmail SMTPS on port 465. Test only to an approved destination, including expiry, resend and account-recovery behavior. [Google App Passwords](https://support.google.com/accounts/answer/185833) [Google SMTP settings](https://developers.google.com/workspace/gmail/imap/imap-smtp)
- Verify SMTP egress and delivery from the chosen Netlify Node function in an approved environment. Observe timeout and recovery behavior against the platform limits.

## Twilio

- Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_MESSAGING_SERVICE_SID` privately. Set up an eligible sender and messaging service and confirm the India route, regulatory registration and any required DLT templates before testing. Trial plans restrict delivery and can restrict custom message content. Verify current route eligibility, sender and destination charges, and budget before activation. [Twilio trial limitations](https://www.twilio.com/docs/usage/trials) [Twilio India SMS guidelines](https://www.twilio.com/en-us/guidelines/in/sms) [Twilio India SMS pricing](https://www.twilio.com/en-us/sms/pricing/in)
- Configure a private independent `OTP_SECRET`. Use an approved recipient to verify delivery, one-time use and session revocation. Mocked OTP validation is covered locally.

## MongoDB Atlas

- Create an approved fresh production database and scoped database user. Restrict network access to approved application egress, choose an appropriate deployment and backups, and store its separate URI as `MONGODB_URI`. Verify connectivity, validators and indexes before production provisioning. Leave provisional inventory in the local environment. [MongoDB Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) [Atlas troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
- Initialize only the fresh production database and bootstrap its first administrator using private temporary configuration. Verify the scope, required indexes and session invalidation before allowing public access.

## GitHub and Netlify

- The Phase 5 authorization resolved Git ownership for the exact workspace. Recheck the GitHub origin and remote refs before upload. Confirm which repository contents the hotel approves for publication. [GitHub existing project import](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- After separate deployment approval, connect the approved repo and confirm Next.js OpenNext support, Node 24 and the configured build command. Add scoped runtime secrets, `APP_URL` and approved provider settings in the appropriate Netlify environment and confirm Atlas network reachability. Verify auth cookies, provider webhook and checkout flows and perform rollback and backup checks before launch. [Netlify Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) [Netlify environment variables](https://docs.netlify.com/build/environment-variables/overview/)
- Check the account's plan before release. Netlify's current credit-based Free plan has a 300-credit monthly hard limit, and projects can pause when the allowance is exhausted. Review function, bandwidth and build consumption before making operational commitments. [Netlify Free plan](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
