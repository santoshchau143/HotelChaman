# Netlify deployment preparation

Current documentation confirms OpenNext support for App Router, route handlers, SSR and image optimization. Node.js 24 is the checked local runtime. Keep MongoDB handlers on Node and verify function timeouts, provider connectivity and Atlas from the approved hosted environment. [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) · [Netlify runtime limits](https://www.netlify.com/knowledge-base/how-to-run-code-at-the-edge-with-netlify-edge-functions/)

Use a fresh Netlify project after approval. Repository settings use `npm run build` and publish `.next`. The Next.js adapter installs automatically. App Router SSR, API handlers and image optimization require the dynamic build. Netlify documents support for Next.js 16, and new sites use Node.js 24. App Route handlers use Node.js so they can run Mongoose, PDFKit and Node crypto. [Netlify Next.js adapter](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) · [Next.js 16 support](https://www.netlify.com/changelog/next-js-16-deploy-on-netlify/) · [Node.js 24 runtime](https://www.netlify.com/changelog/2026-07-07-nodejs-24-default-new-sites/)

1. Supply a fresh Atlas cluster and dedicated database account, confirm Atlas identity and networking, and run `setup:db`, `seed:services` and `setup:admin` against that explicit database using authorized credentials. Import approved room data through the console.
2. Configure runtime secrets in Netlify, set APP_URL to the final HTTPS origin and verify redirects, Secure session cookies, images and downloadable PDFs on the deployed host.
3. Configure Razorpay events payment.captured, payment.failed and refund.processed at `/api/payments/webhook`. Verify in test mode first. After separate SMS approval, confirm outbound Twilio Verify HTTPS and the dedicated Atlas OTP indexes. Keep the Verify secrets scoped to server-side functions. [Twilio setup](TWILIO_SETUP_GUIDE.md)
4. Verify functions, dynamic routes and the database connection by checking an authenticated guest and admin workflow against the staging database. Promote only after staging tests and hotel approval.

Netlify lists 300 monthly credits on its credit-based Free plan. Requests, compute, bandwidth and production deploys draw from the plan, and the synchronous Functions limit is documented as 60 seconds. This app uses request-triggered booking cleanup and visibility-aware polling, with no required background worker. [Netlify pricing and credits](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) · [Functions configuration](https://docs.netlify.com/build/functions/configuration/)

Razorpay advertises standard domestic gateway pricing of 2% plus GST per successful transaction, with account and method terms that may vary. Twilio bills SMS on a usage basis and lists India-specific pricing and fees. [Razorpay pricing](https://razorpay.com/pricing/) · [Twilio India SMS pricing](https://www.twilio.com/en-us/sms/pricing/in)

**Runtime verification status** · Atlas, Netlify and live Razorpay are NOT RUN. Live SMS is DEFERRED — PAID PROVIDER REQUIRED.

