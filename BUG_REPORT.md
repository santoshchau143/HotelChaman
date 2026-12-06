# Phase 11 confirmed bugs

| ID | Severity | Area | Status |
| --- | --- | --- | --- |
| CH-11-01 | High | Razorpay readiness, public settings and checkout | Fixed locally |
| CH-11-02 | Low | Mobile site navigation | Fixed locally |
| CH-11-03 | Medium | Booking confirmations and payment PDFs | Fixed locally |

## CH-11-01 · Checkout eligibility accepted live-mode keys in production

In an isolated Node process, set production mode and provide a synthetic live-prefix key ID plus fixture values for the two secret fields. Call `razorpayReady()` without contacting Razorpay. Expected `false`. The original function returned `true`, which would make the public settings and booking endpoints treat live checkout as enabled if credentials were supplied. The production branch skipped the Test Mode prefix check. Live payment remained disabled in the deployed configuration during this audit.

`src/services/razorpay.js` now requires the Test Mode prefix and both secret fields in every environment. `tests/unit/core.test.js` checks live, unknown, complete test and incomplete test configurations. The live-prefix reproduction returned `false` after the change. External provider transactions are deferred.

## CH-11-02 · Mobile navigation stayed open after returning home via the logo

At 390 CSS pixels in Chromium, open `/rooms`, expand the navigation, then select the header hotel logo. Expected the browser to return home with the menu collapsed. The original browser run reached `/` with `aria-expanded="true"`. The shared navigation persists between pages, and the logo omitted the close handler that the other links used.

`src/components/site-nav.js` now closes the menu when the header logo is selected. `tests/e2e/hotel.spec.js` exercises this path from the gallery. The manual browser reproduction reached home with `aria-expanded="false"` after the change. The existing deployed release still needs the candidate update.

## CH-11-03 · PDFs could show yesterday as the issue date

Generate a confirmation or paid receipt at `2026-12-06T20:00:00Z`, which is early on 7 December in Basti. Expected the document to say 7 December. The original date formatter returned 6 December and the first PDF render exposed the discrepancy. It used the same UTC calendar for issue timestamps and stored check-in and check-out dates.

`src/services/receipt.js` now obtains the issue date from the existing hotel calendar. The regression freezes time at the boundary for both PDF titles and checks the issue date and preserved stay date. Physical printer output was outside the audit.
