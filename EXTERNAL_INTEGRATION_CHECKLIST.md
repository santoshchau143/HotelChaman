# External integration checklist

Live verification for all providers is **NOT RUN**. Existing isolated Razorpay Test Mode NetBanking success and decline passed. Live Twilio Verify SMS is **DEFERRED — PAID PROVIDER REQUIRED**.

The approved initial release is on GitHub `main`. Phase 6 changes are local and await separate release approval. The optimized local build traces both receipt fonts and the Twilio SDK. Production deployment remains pending.

## Razorpay

Use the [Phase 5 Test Mode procedure](RAZORPAY_SETUP_GUIDE.md) for the isolated provider checkout.

- Generate Test Mode API keys and set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Store a separate `RAZORPAY_WEBHOOK_SECRET`. [Razorpay API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/)
- Use an approved HTTPS callback endpoint for `/api/payments/webhook`. Subscribe to `payment.captured`, `payment.failed` and `refund.processed`. Keep the server-side HMAC over the raw request and verify Checkout signature and order, amount, ownership and capture against the provider. [Razorpay webhook verification](https://razorpay.com/docs/webhooks/validate-test/)
- With separate Test Mode approval, exercise success, dismissal, failure, redelivery, late capture, reconciliation and refund. Verify dashboard state and logs, collected revenue, inventory and paid receipt before requesting Live Mode approval.

## Twilio Verify

- Review future service, destination eligibility and pricing in the [Twilio Verify guide](TWILIO_SETUP_GUIDE.md). Keep all three provider entries private and activate only with approval.
- Configure a private independent `OTP_SECRET`. Use an approved recipient to verify delivery, one-time use and session revocation. Mocked OTP validation is covered locally.

## MongoDB Atlas

- Create an approved fresh production database and scoped database user. Restrict network access to approved application egress, choose an appropriate deployment and backups, and store its separate URI as `MONGODB_URI`. Verify connectivity, validators and indexes before production provisioning. Leave provisional inventory in the local environment. [MongoDB Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) [Atlas troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
- Initialize only the fresh production database and bootstrap its first administrator using private temporary configuration. Verify the scope, required indexes and session invalidation before allowing public access.
- Phase 7 should confirm the dedicated Atlas database, least-privilege user, authorized network access and backup policy. Validate the OTP lock and expiry indexes alongside the existing inventory and payment indexes. Keep local fixture records in their isolated databases.

## GitHub and Netlify

- The Phase 5 authorization resolved Git ownership for the exact workspace. Recheck the GitHub origin and remote refs before upload. Confirm which repository contents the hotel approves for publication. [GitHub existing project import](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- After separate deployment approval, connect the approved repo and confirm Next.js OpenNext support, Node 24 and the configured build command. Add scoped runtime secrets, `APP_URL` and approved provider settings in the appropriate Netlify environment and confirm Atlas network reachability. Verify auth cookies, provider webhook and checkout flows and perform rollback and backup checks before launch. [Netlify Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) [Netlify environment variables](https://docs.netlify.com/build/environment-variables/overview/)
- Check the account's plan before release. Netlify's current credit-based Free plan has a 300-credit monthly hard limit, and projects can pause when the allowance is exhausted. Review function, bandwidth and build consumption before making operational commitments. [Netlify Free plan](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)


## Phase 7 Atlas and Netlify handoff

Use the [Atlas setup guide](MONGODB_ATLAS_SETUP_GUIDE.md) for provisioning and the [Netlify deployment checklist](NETLIFY_DEPLOYMENT_CHECKLIST.md) for Node.js, egress, environment and post-deployment checks. Actual SMS delivery remains **DEFERRED — PAID PROVIDER REQUIRED**.
