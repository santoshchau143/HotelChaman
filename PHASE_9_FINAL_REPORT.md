# Phase 9 production verification report

The portfolio demonstration is live at [grandhotelchaman.netlify.app](https://grandhotelchaman.netlify.app). The [administrator login](https://grandhotelchaman.netlify.app/admin/login) is reachable.

- **PASS.** Verified HTTPS, Atlas-backed lists and availability, mobile menu navigation, layout at three widths, anonymous admin and PDF denial, and sanitized validation errors. Five workstation samples per route measured 641 ms median for the homepage and 556 ms for the room API.
- **PASS, owner-confirmed.** The permanent Atlas IPv4 access entry is active. The previous temporary rule plan no longer applies.
- **PASS.** Administrator email and mobile sign-in reached the same account. The dashboard page and API responded successfully. Both sessions had Secure, HttpOnly, SameSite=Lax cookies with a four-hour lifetime. Cross-origin logout was rejected, and revoked sessions returned HTTP 401. The live status API confirmed SMS is unavailable.
- **PARTIAL.** The owner confirmed Netlify shows Published for the approved SHA. Private deployment logs were unavailable. Guest checks remain read-only by owner direction.
- **DEFERRED — PAID PROVIDER REQUIRED.** Actual SMS delivery. Live Razorpay payments are disabled.
- **PARTIAL.** Post-deployment Atlas count found one guest record after the zero-guest preflight. Its details were not accessed and no smoke test created or altered it.
- **PORTFOLIO ONLY.** Cloud rooms and services are empty. Commercial readiness requires verified inventory, provider approval and an approved restricted Atlas network path.

Netlify Free has a 300-credit monthly hard cap and one concurrent build on its current credit-based plan. A successful production deploy uses 15 credits. Runtime usage and bandwidth also draw from the allowance. Availability is subject to the account's plan, usage and service limits. [Netlify credit limits](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) · [Netlify credit usage](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/)

The live origin check accepted the assigned HTTPS origin and rejected a different origin with HTTP 403. The accepted request deliberately contained malformed JSON and stopped with HTTP 400 before registration.
